// ============================================================
// 03_01_문서_불러오기_실습.js
// 각 실습의 Step별 정답 코드 (주석으로 단계 표시)
// 실제 환경: @supabase/supabase-js, @aws-sdk/client-s3, express
// CSV 등 외부 파일은 같은 폴더 기준 경로 사용
// ============================================================

import "dotenv/config";
import express from "express";
import { createClient } from "@supabase/supabase-js";
import { S3Client, GetObjectCommand } from "@aws-sdk/client-s3";

const requiredEnv = ["SUPABASE_URL", "SUPABASE_KEY", "AWS_REGION", "S3_BUCKET"];
const missingEnv = requiredEnv.filter((name) => !process.env[name]);
if (missingEnv.length > 0) {
  throw new Error(`필수 환경 변수가 없습니다: ${missingEnv.join(", ")} (.env 파일을 확인하세요)`);
}

function httpError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

const app = express();
app.use(express.json());

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_KEY
);
const s3 = new S3Client({ region: process.env.AWS_REGION });
const BUCKET = process.env.S3_BUCKET;


// ── 실습 0 (워밍업): 기존 chat·멀티턴 동작 재현 ────────────
// Gemini 호출 직전에 messages 배열을 관찰하는 로그를 추가한다.
//
// app.post("/api/chat", async (req, res) => {
//   const { messages } = req.body;
//   // Step 1: 보내기 직전 배열 관찰
//   console.log("보낼 messages 개수:", messages.length);
//   console.log(JSON.stringify(messages, null, 2));
//   // Step 2: 기존 Gemini 호출 (지난 시간 코드 그대로)
//   const result = await callGemini(messages);
//   res.json({ answer: result });
// });
//
// 케이스 A: "스마트 팩토리가 뭐야?" 단일 질문 → 답 확인
// 케이스 B: "내 이름은 민수야" → "이름이 뭐라고 했지?"
//   두 번째 응답에 "민수"가 나오면 멀티턴 정상


// ── 실습 1: Supabase 문서 목록 조회 ───────────────────────

// Step 1: 전체 목록 조회
async function listDocuments() {
  const { data, error } = await supabase
    .from("documents")
    .select("*");
  if (error) throw error;
  return data;
}

// Step 2: 단건 조회 (id로 한 건)
async function findDocument(id) {
  const { data, error } = await supabase
    .from("documents")
    .select("*")
    .eq("id", id)
    .single();
  if (error) throw error;
  return data;
}

// 케이스 A 확인용
// const docs = await listDocuments();
// console.log("문서 개수:", docs.length);
// docs.forEach((d) => console.log(d.id, d.name));

// 케이스 B 확인용
// const doc = await findDocument("여기에-실제-id");
// console.log(doc); // s3_key 필드가 있는지 확인


// ── 실습 2: 문서 조회 + S3 본문 읽기 콘솔 출력 ────────────

// Step 1: 메타데이터 조회로 S3 키 확보
// Step 2: 그 키로 S3 본문 읽기
// Step 3: 본문 일부와 글자 수를 콘솔에 출력
async function printDocumentBody(id) {
  // Step 1
  const doc = await findDocument(id);

  // Step 2
  const command = new GetObjectCommand({
    Bucket: BUCKET,
    Key: doc.s3_key,
  });
  const response = await s3.send(command);
  const text = await response.Body.transformToString();

  // Step 3
  console.log("앞부분:", text.slice(0, 100));
  console.log("총 글자 수:", text.length);
  return text;
}

// 케이스 A: 콘솔 스크립트 — 위 함수에 id를 넣어 직접 실행
// await printDocumentBody("여기에-실제-id");

// 케이스 B: 임시 GET 라우트로 호출
app.get("/api/files/:id/body-log", async (req, res) => {
  const text = await printDocumentBody(req.params.id);
  res.json({ length: text.length });
});


// ── 실습 3: getDocumentText 함수 완성 (방어 버전) ─────────

// Step 1: 조회 — 없는 문서면 즉시 에러
// Step 2: 읽기 — 잘못된 키면 S3가 NoSuchKey 에러
// Step 3: 정리 — trim 후 빈 본문이면 에러
export async function getDocumentText(id) {
  // Step 1
  const { data: doc, error } = await supabase
    .from("documents")
    .select("*")
    .eq("id", id)
    .single();
  if (error) {
    if (error.code === "PGRST116") {
      throw httpError("문서를 찾을 수 없습니다.", 404);
    }
    throw error;
  }
  if (!doc) {
    throw httpError("문서를 찾을 수 없습니다.", 404);
  }

  // Step 2
  let text;
  try {
    const command = new GetObjectCommand({
      Bucket: BUCKET,
      Key: doc.s3_key,
    });
    const response = await s3.send(command);
    if (!response.Body) {
      throw new Error("S3 응답에 문서 본문이 없습니다.");
    }
    text = await response.Body.transformToString();
  } catch (error) {
    if (
      error.name === "NoSuchKey" ||
      error.name === "NotFound" ||
      error.$metadata?.httpStatusCode === 404
    ) {
      throw httpError("문서 파일을 찾을 수 없습니다.", 404);
    }
    throw error;
  }

  // Step 3
  text = text.trim().replace(/\n{3,}/g, "\n\n");
  if (text.length === 0) {
    throw httpError("문서 내용이 없습니다.", 422);
  }
  return text;
}

// 확인: 정상 id와 없는 id로 각각 호출
// console.log((await getDocumentText("정상-id")).length);
// try { await getDocumentText("없는-id"); }
// catch (e) { console.log("에러:", e.message); }


// ── 실습 4: 문서 본문 응답 라우트 + Postman 검증 ──────────

// GET /api/files/:id/text
// 정상 id → { text, length }
// 없는 id → 404 + 에러 메시지
app.get("/api/files/:id/text", async (req, res) => {
  try {
    const text = await getDocumentText(req.params.id);
    res.json({ text, length: text.length });
  } catch (err) {
    const statusCode = err.statusCode || 500;
    if (statusCode === 500) {
      console.error("문서 조회 중 오류:", err);
    }
    res.status(statusCode).json({
      error: statusCode === 500 ? "문서 조회 중 오류가 발생했습니다." : err.message,
    });
  }
});

// Postman 검증 순서
// 1) 정상 id 호출 → 200 + 본문/글자 수
// 2) 없는 id 호출 → 404 + "문서를 찾을 수 없습니다."

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`서버 실행: ${PORT}`));
