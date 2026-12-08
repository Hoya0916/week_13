// ============================================================
// 02_Gemini_API와_AI_채팅_구현_실습코드.js
// Gemini API와 AI 채팅 구현 모듈 - 실습 정답 코드
// 각 실습의 Step 별 정답을 주석과 함께 정리했습니다.
// ============================================================
//
// 공통 준비 (백엔드):
//   npm install @google/genai express dotenv
//   .env 파일에 GEMINI_API_KEY=발급받은키
//
//   import 'dotenv/config';
//   import { GoogleGenAI } from '@google/genai';
//   const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
//
// React 실습(13,15,16,17,18,19,20)은 프론트엔드 컴포넌트 코드입니다.
// ============================================================

import 'dotenv/config';
import { GoogleGenAI } from '@google/genai';
import express from 'express';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });


// ─────────────────────────────────────────────
// 실습 1 — 첫 API 호출 직접 해보기
// ─────────────────────────────────────────────
// 케이스 A: 일반 / B: 제조 도메인 / C: 형식 지정

const res1 = await ai.models.generateContent({
  model: 'gemini-2.5-flash',
  contents: '스마트 팩토리가 무엇인지 한 줄로 설명해줘',   // 케이스 A
});
console.log(res1.text);
// 같은 질문을 두 번 호출하면 답이 조금 달라짐(확률적 생성)


// ─────────────────────────────────────────────
// 실습 2 — 토큰·비용 출력 붙이기
// ─────────────────────────────────────────────

const u2 = res1.usageMetadata;
const cost2 =
  (u2.promptTokenCount / 1000000) * 0.30 +     // 입력 단가
  (u2.candidatesTokenCount / 1000000) * 2.50;  // 출력 단가
console.log('입력 토큰:', u2.promptTokenCount);
console.log('출력 토큰:', u2.candidatesTokenCount);
console.log('이번 호출 비용(USD):', cost2);
// 답이 길수록 출력 토큰과 비용이 커짐


// ─────────────────────────────────────────────
// 실습 3 — 파라미터 바꿔 응답 비교
// ─────────────────────────────────────────────
// 케이스 A: temperature / B: maxOutputTokens / C: 둘 함께

// 케이스 A: temperature 비교 (낮음 vs 높음)
for (const temp of [0.1, 1.0]) {
  const r = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: '공장 안전의 중요성을 설명해줘',
    config: { temperature: temp },
  });
  console.log(`temp=${temp}:`, r.text);
}
// 낮으면 일관, 높으면 다양


// ─────────────────────────────────────────────
// 실습 4 — systemInstruction 맛보기
// ─────────────────────────────────────────────
// 케이스 A: 역할 / B: 말투 / C: 형식

// 지정 없이
const noSys = await ai.models.generateContent({
  model: 'gemini-2.5-flash', contents: '설비에서 이상한 소리가 나요',
});
console.log('지정 없음:', noSys.text);

// 지정 있게
const withSys = await ai.models.generateContent({
  model: 'gemini-2.5-flash',
  contents: '설비에서 이상한 소리가 나요',
  config: { systemInstruction: '너는 친절한 현장 도우미다. 3줄 이내로 답한다.' },
});
console.log('지정 있음:', withSys.text);
// 말투와 형식이 달라짐을 비교


// ─────────────────────────────────────────────
// 실습 5 — 채팅 라우트 백지에서 작성 (Gemini 연결 전)
// ─────────────────────────────────────────────

const app = express();
app.use(express.json());   // Step 1: req.body 사용 준비

// Step 2~4: async 라우트 선언 + 질문 꺼내 그대로 되돌리기
app.post('/api/chat', async (req, res) => {
  const message = req.body.message;
  res.json({ reply: message });   // 일단 메아리로 동작 확인
});


// ─────────────────────────────────────────────
// 실습 6 — 라우트에 Gemini 연결하기
// ─────────────────────────────────────────────
// (실습 5의 라우트를 Gemini 호출로 교체)

app.post('/api/chat', async (req, res) => {
  try {
    const message = req.body.message;                 // Step 2
    const r = await ai.models.generateContent({       // Step 3
      model: 'gemini-2.5-flash', contents: message,
    });
    res.json({ reply: r.text });                      // Step 4
  } catch (err) {                                     // Step 5
    res.status(500).json({ error: 'AI 호출에 실패했습니다' });
  }
});


// ─────────────────────────────────────────────
// 실습 7 — routes 폴더로 분리하기
// ─────────────────────────────────────────────
// 파일: routes/chat.js
//
//   import express from 'express';
//   import { GoogleGenAI } from '@google/genai';
//   const router = express.Router();
//   const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
//   router.post('/', async (req, res) => { ... 실습 6 내용 ... });
//   export default router;
//
// 파일: server.js (메인)
//   import chatRouter from './routes/chat.js';
//   app.use('/api/chat', chatRouter);


// ─────────────────────────────────────────────
// 실습 9 — Postman으로 채팅 API 테스트
// ─────────────────────────────────────────────
// Postman 설정 (코드가 아닌 도구 설정):
//   - 방식: POST
//   - 주소: http://localhost:3000/api/chat
//   - Body: raw -> JSON 선택
//   - 내용: { "message": "설비 점검 주기는 어떻게 정하나요?" }
//   - 응답의 reply 에 AI 답이 들어 있는지 확인


// ─────────────────────────────────────────────
// 실습 10 — 에러 응답 처리 추가
// ─────────────────────────────────────────────

app.post('/api/chat', async (req, res) => {
  const message = req.body.message;
  // 입력 검사: 빈 질문이면 호출 없이 오류 응답
  if (!message || message.trim() === '') {
    return res.status(400).json({ error: '질문을 입력해 주세요' });
  }
  try {
    const r = await ai.models.generateContent({
      model: 'gemini-2.5-flash', contents: message,
    });
    res.json({ reply: r.text });
  } catch (err) {
    res.status(500).json({ error: '잠시 후 다시 시도해 주세요' });
  }
});


// ─────────────────────────────────────────────
// 실습 11 — 멀티턴 대화 구현
// ─────────────────────────────────────────────
// 케이스 A: 2턴 / B: 3턴 / C: 멀티턴 없이 비교

const history = [
  { role: 'user',  parts: [{ text: '설비 점검 주기는 어떻게 정하나요?' }] },
  { role: 'model', parts: [{ text: '설비 종류와 사용 빈도에 따라 정합니다.' }] },
  { role: 'user',  parts: [{ text: '방금 말한 것 중 사용 빈도를 더 설명해줘' }] },
];
const res11 = await ai.models.generateContent({
  model: 'gemini-2.5-flash', contents: history,
});
console.log(res11.text);
// 후속 질문에서 AI가 앞 대화를 참고해 답함.
// 멀티턴 없이 마지막 질문만 보내면 "방금 말한 것"을 모름.


// ─────────────────────────────────────────────
// 실습 13 — 입력창과 전송 UI 만들기 (React)
// ─────────────────────────────────────────────
// import { useState } from 'react';
//
// function ChatApp() {
//   const [input, setInput] = useState('');         // Step 1
//   function handleSend() {                          // Step 4
//     console.log('보낼 질문:', input);
//     setInput('');                                  // Step 5: 초기화
//   }
//   return (
//     <div>
//       <input value={input}                          // Step 2: 연결
//              onChange={(e) => setInput(e.target.value)} />
//       <button onClick={handleSend}>전송</button>    // Step 3
//     </div>
//   );
// }


// ─────────────────────────────────────────────
// 실습 15 — fetch로 백엔드 호출하기 (React)
// ─────────────────────────────────────────────
// async function sendMessage() {
//   try {
//     const res = await fetch('/api/chat', {
//       method: 'POST',
//       headers: { 'Content-Type': 'application/json' },
//       body: JSON.stringify({ message: input }),
//     });
//     const data = await res.json();
//     console.log('AI 답:', data.reply);
//   } catch (err) {
//     console.log('호출 실패:', err);
//   }
// }


// ─────────────────────────────────────────────
// 실습 16 — 받은 답을 화면에 표시하기 (React)
// ─────────────────────────────────────────────
// const [messages, setMessages] = useState([]);
//
// async function sendMessage() {
//   // Step 1: 사용자 질문을 즉시 추가
//   setMessages((prev) => [...prev, { role: 'user', text: input }]);
//   setInput('');                                   // Step 2
//   const res = await fetch('/api/chat', {           // Step 3
//     method: 'POST',
//     headers: { 'Content-Type': 'application/json' },
//     body: JSON.stringify({ message: input }),
//   });
//   const data = await res.json();
//   // Step 4: AI 답을 추가
//   setMessages((prev) => [...prev, { role: 'ai', text: data.reply }]);
// }
//
// // 렌더링: messages.map((m, i) => (
// //   <div key={i} className={m.role}>{m.text}</div>
// // ))


// ─────────────────────────────────────────────
// 실습 17 — 로딩 표시 UI 추가 (React)
// ─────────────────────────────────────────────
// const [isLoading, setIsLoading] = useState(false);
//
// async function sendMessage() {
//   setIsLoading(true);                              // 전송 시작
//   try {
//     // ... fetch 호출 및 답 추가 ...
//   } finally {
//     setIsLoading(false);                           // 답/실패 후
//   }
// }
//
// // 화면: {isLoading && <p>AI가 답변 중이에요...</p>}
// //       <button onClick={sendMessage} disabled={isLoading}>전송</button>


// ─────────────────────────────────────────────
// 실습 18 — 에러 메시지 UI 추가 (React)
// ─────────────────────────────────────────────
// const [error, setError] = useState('');
//
// async function sendMessage() {
//   setError('');                                    // 이전 에러 지움
//   try {
//     // ... fetch 호출 ...
//   } catch (err) {
//     setError('오류가 났어요. 잠시 후 다시 시도해 주세요.');
//   }
// }
//
// // 화면: {error && <p className="error">{error}</p>}


// ─────────────────────────────────────────────
// 실습 19 — 전체 채팅 기능 완성하기 (React 통합)
// ─────────────────────────────────────────────
// async function sendMessage() {
//   if (!input.trim()) return;                       // 빈 입력 방지
//   const userMsg = { role: 'user', text: input };
//   setMessages((prev) => [...prev, userMsg]);
//   setInput('');
//   setIsLoading(true);
//   setError('');
//   try {
//     // 멀티턴: 이전 대화를 함께 전송
//     const history = [...messages, userMsg].map((m) => ({
//       role: m.role === 'ai' ? 'model' : 'user',
//       parts: [{ text: m.text }],
//     }));
//     const res = await fetch('/api/chat', {
//       method: 'POST',
//       headers: { 'Content-Type': 'application/json' },
//       body: JSON.stringify({ history }),
//     });
//     const data = await res.json();
//     setMessages((prev) => [...prev, { role: 'ai', text: data.reply }]);
//   } catch (err) {
//     setError('잠시 후 다시 시도해 주세요.');
//   } finally {
//     setIsLoading(false);
//   }
// }


// ─────────────────────────────────────────────
// 실습 20 — UX 개선 적용하기 (React)
// ─────────────────────────────────────────────
// 케이스 A: 엔터 전송 / B: 자동 스크롤 / C: 빈 입력 방지

// A) 엔터 전송: 입력창에 키 입력 핸들러
// onKeyDown={(e) => { if (e.key === 'Enter') sendMessage(); }}

// B) 자동 스크롤: 메시지 변경 시 맨 아래로
// import { useEffect, useRef } from 'react';
// const endRef = useRef(null);
// useEffect(() => {
//   endRef.current?.scrollIntoView({ behavior: 'smooth' });
// }, [messages]);
// // 대화 영역 끝에 <div ref={endRef} />

// C) 빈 입력 방지: 전송 함수 시작에서 검사
// if (!input.trim()) return;


// ─────────────────────────────────────────────
// 실습 21 — 자주 나는 오류 해결하기
// ─────────────────────────────────────────────
// 케이스 A: 키 오류
//   증상: 401/인증 관련 오류 또는 호출 실패
//   원인: .env 의 키 오타, 앞뒤 공백, dotenv 미설정
//   해결: import 'dotenv/config' 확인, 키 값 재확인, 새 키 발급
//
// 케이스 B: 이름 불일치
//   증상: req.body.message 가 undefined, AI가 빈 질문에 답함
//   원인: 화면은 message 로 보냈는데 서버가 다른 이름으로 꺼냄
//   해결: 화면의 body 키와 서버의 req.body.[키] 이름을 일치시킴
//
// 케이스 C: express.json 누락
//   증상: req.body 자체가 undefined
//   원인: app.use(express.json()) 를 빠뜨림
//   해결: 라우트 등록 전에 app.use(express.json()) 추가
