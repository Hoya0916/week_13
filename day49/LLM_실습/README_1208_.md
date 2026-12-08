# LLM 실습

현재까지의 JavaScript 실습 파일과 실행 방법입니다.

## 실습 파일

- [`01_llm개념.js`](./01_llm개념.js): LLM, 토큰 수 계산, API 사용 비용 확인
- [`01_02_제미나이_api_채팅_구현.js`](./01_02_제미나이_api_채팅_구현.js): Gemini API 호출, Express 채팅 라우트, React 채팅 UI 예제
- [`03_01_문서_불러오기_실습.js`](./03_01_문서_불러오기_실습.js): Supabase에서 문서 정보를 조회하고 S3에서 본문을 가져오는 Express API

## 준비

Node.js 22 이상이 필요합니다. 프로젝트 폴더에서 의존성을 설치합니다.

```bash
npm install
```

Gemini 실습을 실행하려면 프로젝트 루트의 `.env` 파일에 API 키를 설정합니다.

```env
GEMINI_API_KEY=발급받은_API_키
```

### 문서 불러오기 실습 설정

실습에 필요한 예제 문서와 Supabase 테이블 정의가 준비되어 있습니다.

- [`samples/documents/maintenance-guide.txt`](./samples/documents/maintenance-guide.txt)
- [`samples/documents/safety-checklist.txt`](./samples/documents/safety-checklist.txt)
- [`supabase/setup.sql`](./supabase/setup.sql)

#### 1. Supabase 테이블과 예제 데이터 만들기

Supabase 프로젝트의 **SQL Editor**에서 `supabase/setup.sql` 내용을 실행합니다. `documents` 테이블과 두 예제 문서의 메타데이터가 생성되고, RLS가 활성화되어 예제 ID 두 건만 `anon`/`authenticated` 역할에서 읽을 수 있습니다. 이 실습은 서버에서 `publishable` key(기존 프로젝트는 `anon` key)를 사용합니다. SQL Editor에서 실행하는 seed 작업과 달리, publishable key를 이용한 API 쓰기는 RLS 정책으로 허용되지 않습니다.

#### 2. AWS CLI 설정 및 S3 버킷 만들기

Windows에서는 PowerShell에서 AWS CLI를 설치하고 새 PowerShell 창에서 설치를 확인합니다.

```powershell
winget install --id Amazon.AWSCLI -e
aws --version
```

AWS IAM에서 실습용 자격 증명을 준비하세요. 사용자/역할에는 버킷 생성 및 퍼블릭 액세스 차단 설정 권한, 해당 버킷의 객체 업로드·조회 권한이 필요합니다. 루트 계정 액세스 키나 관리자 권한 키 대신 최소 권한의 자격 증명을 사용하세요. 다음 명령으로 기본 AWS CLI 프로필을 설정하고 인증을 확인합니다.

```powershell
aws configure
aws sts get-caller-identity
```

`aws configure`에서 액세스 키, 시크릿 키, 기본 리전 `ap-northeast-2`, 출력 형식 `json`을 입력합니다. 버킷 이름은 전 세계에서 고유해야 합니다. 아래 예시 이름을 고유한 소문자/숫자/하이픈 조합으로 바꾸어 실행하세요.

```powershell
$BucketName = "llm-practice-yourname-2026-unique"
aws s3api create-bucket --bucket $BucketName --region ap-northeast-2 --create-bucket-configuration LocationConstraint=ap-northeast-2
aws s3api put-public-access-block --bucket $BucketName --public-access-block-configuration "BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true"
aws s3 cp .\samples\documents s3://$BucketName/documents/ --recursive
aws s3 ls s3://$BucketName/documents/
```

버킷 이름은 예시이므로 고유한 영문 소문자/숫자/하이픈 이름으로 바꾸세요. `BucketAlreadyExists`가 나오면 다른 이름으로 다시 만듭니다. 버킷을 공개하지 마세요. 코드는 AWS CLI의 기본 자격 증명 프로필을 사용해 S3 객체를 읽습니다. AWS 리소스에는 요금이 발생할 수 있습니다.

#### 3. 로컬 환경 변수 설정

프로젝트 폴더에서 `.env`가 아직 없을 때만 예제 환경 파일을 복사하세요. 이미 `.env`가 있으면 덮어쓰지 말고 파일을 열어 필요한 항목만 추가하거나 수정합니다. `.env`는 Git에서 제외됩니다.

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
code .env
```

다음 항목을 채웁니다. `S3_BUCKET`에는 위에서 만든 버킷 이름을 그대로 입력합니다.

```env
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_KEY=Supabase_publishable_key
AWS_REGION=ap-northeast-2
S3_BUCKET=위에서_만든_버킷_이름
```

#### 4. 서버 실행 및 실습

```bash
npm install
node .\03_01_문서_불러오기_실습.js
```

서버가 `3000` 포트에서 실행되면 **다른 PowerShell 창**에서 첫 번째 문서를 요청합니다.

```powershell
Invoke-RestMethod http://localhost:3000/api/files/00000000-0000-4000-8000-000000000001/text
```

`00000000-0000-4000-8000-000000000001`은 `supabase/setup.sql`에서 첫 번째 예제 문서에 지정한 UUID 기본 키입니다. 임의의 값이나 실제 사용자 ID가 아니며, SQL 실행 시 `설비 정기 점검 안내` 문서의 ID로 등록됩니다. 두 번째 문서는 ID 끝의 `0002`를 사용합니다.

`text`와 `length`가 나오면 Supabase 조회와 S3 다운로드가 모두 성공한 것입니다. `문서를 찾을 수 없습니다.`와 함께 404가 나오면 `supabase/setup.sql`을 최신 내용으로 다시 실행하고, `.env`의 `SUPABASE_URL`이 그 프로젝트를 가리키는지 확인하세요. Table Editor에서 행이 보여도 API 역할에 해당 행을 읽는 RLS 정책이 없으면 조회 결과가 비어 404가 날 수 있습니다. 이 실습의 SQL은 두 예제 ID에 한해서만 읽기를 허용합니다.

`new row violates row-level security policy` 오류는 publishable/anon key로 행을 쓰려 할 때 발생합니다. 예제 행은 SQL Editor에서 `supabase/setup.sql`을 실행해 등록하세요. `.env`의 `SUPABASE_KEY`를 바꾸었다면 실행 중인 Node 서버를 중지하고 다시 시작하세요.

문제가 생기면 다음을 확인하세요.

- `필수 환경 변수가 없습니다`: `.env` 위치와 `SUPABASE_URL`, `SUPABASE_KEY`, `AWS_REGION`, `S3_BUCKET` 값
- 404 `문서를 찾을 수 없습니다.`: 최신 `supabase/setup.sql`을 실행했는지, `.env`가 같은 프로젝트를 가리키는지, `read sample documents` RLS 정책이 있는지 확인
- AWS `AccessDenied`: AWS CLI 자격 증명 및 해당 버킷의 `s3:GetObject` 권한
- S3 `NoSuchKey`: 버킷에 `documents/maintenance-guide.txt` 경로로 업로드했는지, SQL의 `s3_key`와 일치하는지
- 연결/리전 오류: `aws sts get-caller-identity` 결과, 버킷 리전과 `.env`의 `AWS_REGION` 일치 여부

서버는 설정이 빠지면 시작 단계에서 누락된 변수 이름을 표시합니다. S3 권한이나 네트워크 등 예상하지 못한 조회 오류는 서버 콘솔에 원인을 기록하고 HTTP 500을 반환합니다.

## 다른 실습 실행

```powershell
node .\01_llm개념.js
node .\01_02_제미나이_api_채팅_구현.js
```

이 두 Gemini 실습에는 유효한 `GEMINI_API_KEY`와 인터넷 연결이 필요하며, API 사용량에 따라 비용이 발생할 수 있습니다. 채팅 파일은 실습 예제를 모은 스크립트라 별도 HTTP 서버 실행 코드는 포함하지 않습니다.
