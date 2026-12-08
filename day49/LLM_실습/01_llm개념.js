// ============================================================
// 01_LLM_개념과_토큰_비용_실습코드.js
// LLM 개념과 토큰·비용 모듈 - 실습 정답 코드
// 각 실습의 Step 별 정답을 주석과 함께 정리했습니다.
// ============================================================
//
// 공통 준비:
//   import 'dotenv/config';
//   import { GoogleGenAI } from '@google/genai';
//   const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
//
// 아래 모든 실습은 이 준비가 되어 있다고 가정합니다.
// ============================================================

import 'dotenv/config';
import { GoogleGenAI } from '@google/genai';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });


// ─────────────────────────────────────────────
// 실습 1 — 토크나이저로 토큰 수·비용 계산
// ─────────────────────────────────────────────
// 케이스 A: 짧은 한국어 / B: 제조 문서 문단 / C: 같은 의미 영어

// Step 1: countTokens 로 토큰 수 확인
const ex1 = await ai.models.countTokens({
  model: 'gemini-2.5-flash',
  contents: '이 작업지시서 요약해줘',   // 케이스 A
});
console.log('토큰 수:', ex1.totalTokens);

// Step 2: 입력 단가($0.30/백만)를 곱해 비용 계산
const ex1Cost = (ex1.totalTokens / 1000000) * 0.30;
console.log('예상 입력 비용(USD):', ex1Cost);

// Step 3: 1회 비용이 매우 작은 값임을 확인
// (예: 15토큰이면 약 0.0000045 USD)


// ─────────────────────────────────────────────
// 실습 2 — 입력 길이를 바꿔 토큰·비용 변화 관찰
// ─────────────────────────────────────────────
// 케이스 A: 한 문장 / B: 한 문단 / C: 여러 문단

const cases2 = {
  A: '이 문서 요약해줘',
  B: '설비 점검 시 온도와 압력을 기록하고 이상 시 즉시 보고한다. ' +
     '점검 주기는 설비 종류에 따라 다르게 정한다.',
  C: '설비 점검 시 온도와 압력을 기록하고 이상 시 즉시 보고한다. ' +
     '점검 주기는 설비 종류에 따라 다르게 정한다. ' +
     '안전 보호구는 작업 전 반드시 착용한다. ' +
     '이상 항목은 별도 양식에 기록해 보관한다.',
};

// Step 1~3: 세 케이스의 토큰 수를 각각 기록하고 비교
for (const [name, t] of Object.entries(cases2)) {
  const r = await ai.models.countTokens({
    model: 'gemini-2.5-flash', contents: t,
  });
  const cost = (r.totalTokens / 1000000) * 0.30;
  console.log(`케이스 ${name}: ${r.totalTokens}토큰 / ${cost} USD`);
}
// 길이가 늘수록 토큰과 비용이 함께 증가함을 확인


// ─────────────────────────────────────────────
// 실습 3 — 한글·영어·코드 토큰 효율 비교
// ─────────────────────────────────────────────

const cases3 = {
  한국어: '설비의 온도가 기준치를 초과했습니다',
  영어:   'The equipment temperature exceeded the threshold',
  코드:   'if (temp > threshold) { alert("초과"); }',
};

// Step 1~3: 세 형태의 토큰 수를 표로 비교
for (const [name, t] of Object.entries(cases3)) {
  const r = await ai.models.countTokens({
    model: 'gemini-2.5-flash', contents: t,
  });
  console.log(`${name}: ${r.totalTokens}토큰`);
}
// 같은 의미라도 한글이 영어보다 토큰을 더 쓰는 경향을 관찰
// (문장에 따라 다를 수 있음). 코드의 기호·줄바꿈도 토큰을 차지


// ─────────────────────────────────────────────
// 실습 4 — 토큰·비용 추정 미니 계산기
// ─────────────────────────────────────────────
// Step 1: 토큰 세기  Step 2: 비용 계산  Step 3: 출력

async function miniCalculator(text) {
  // Step 1: 토큰 수 세기
  const r = await ai.models.countTokens({
    model: 'gemini-2.5-flash', contents: text,
  });
  const tokens = r.totalTokens;

  // Step 2: 입력 단가 적용
  const inputCost = (tokens / 1000000) * 0.30;

  // Step 3: 보기 좋게 출력
  console.log('─────────────');
  console.log('입력 토큰:', tokens);
  console.log('예상 입력 비용(USD):', inputCost);
  return { tokens, inputCost };
}

// 케이스 A: 한 문장
await miniCalculator('이 작업지시서를 한 줄로 요약해줘');

// 케이스 C: 누적 대화(질문 3개 이어붙임) — 토큰·비용이 훨씬 큼
const q1 = '설비 점검 주기는 어떻게 정하나요?';
const q2 = '방금 말한 것 중 사용 빈도를 더 설명해줘';
const q3 = '그럼 고장이 잦은 설비는 어떻게 하나요?';
await miniCalculator(q1 + ' ' + q2 + ' ' + q3);
// 누적 대화 케이스가 한 문장보다 토큰·비용이 훨씬 크다는 것을 확인.
// 출력 단가($2.50)가 입력보다 비싸므로, 답이 길어질수록 총비용은
// 입력 비용만으로 추정한 값보다 더 커진다는 점에 유의.
