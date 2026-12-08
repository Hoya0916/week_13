"""
모듈 02 대화형 제조 Assistant 구현 - 실습 정답 코드
=====================================================
각 실습의 Step별 정답 구조를 파이썬으로 정리했습니다.
실제 Node.js/Express/React 구현은 수업 중 진행하며,
여기서는 핵심 자료구조와 프롬프트 문자열을 정답으로 보여줍니다.
"""

# ══════════════════════════════════════════════
# 실습 1. 멀티턴 챗 백엔드 (케이스 A - 히스토리 직접 관리)
# ══════════════════════════════════════════════

# Step 1~4: 요청을 받아 히스토리에 추가하고, 응답도 다시 누적
def chat_turn(history, system, user_text, model_reply):
    # Step 2: 사용자 메시지 추가
    history.append({"role": "user", "text": user_text})
    # Step 3: system + history를 모델에 전송 (여기선 model_reply로 시연)
    # Step 4: 모델 응답을 다시 히스토리에 누적
    history.append({"role": "model", "text": model_reply})
    return history

system = "너는 제조 안전 Assistant다. 모르면 모른다고 답한다."
hist = []
hist = chat_turn(hist, system, "3호기 점검 주기?", "3호기는 매주 점검합니다.")
hist = chat_turn(hist, system, "그럼 4호기는?", "4호기 정보는 문서 확인이 필요합니다.")
print("누적 메시지 수:", len(hist))
# 출력: 누적 메시지 수: 4
print(hist[-1]["text"])
# 출력: 4호기 정보는 문서 확인이 필요합니다.


# ══════════════════════════════════════════════
# 실습 4. S3 문서를 읽어 질문과 결합 (케이스 B - 설비점검표)
# ══════════════════════════════════════════════

# Step 2~3: 읽어온 문서 내용을 결합 프레임에 맞춰 프롬프트로 만든다
def make_doc_prompt(doc_text, question):
    return (
        "다음은 참고할 문서 내용입니다.\n"
        f"---\n{doc_text}\n---\n"
        "위 문서에 있는 내용만으로 답하세요.\n"
        "문서에 없으면 '문서에서 확인할 수 없습니다'라고 답하세요.\n"
        f"질문: {question}"
    )

# (강사가 S3에 올려둔 짧은 샘플 문서 가정)
checklist = "설비점검표 - 점검 항목: 벨트 장력, 윤활유, 베어링 / 점검 주기: 매주"
prompt = make_doc_prompt(checklist, "점검 주기가 어떻게 돼?")
print("프롬프트 길이:", len(prompt), "자")
# 출력: 프롬프트 길이: 141 자
print("문서 포함 여부:", "설비점검표" in prompt)
# 출력: 문서 포함 여부: True


# ══════════════════════════════════════════════
# 실습 7. 예외 처리 적용 (케이스 A·B·C)
# ══════════════════════════════════════════════

def safe_answer(doc, question, simulate_error=False):
    # 케이스 A: 문서 없음 - 호출 전 차단
    if not doc:
        return "먼저 문서를 선택해주세요."
    try:
        # 케이스 B: API 호출 실패 시뮬레이션
        if simulate_error:
            raise RuntimeError("API 호출 실패")
        result = f"답변: {question}"
        # 케이스 C: 빈 응답 처리
        if not result.strip():
            return "답변을 생성하지 못했습니다. 다시 시도해주세요."
        return result
    except Exception:
        return "일시적인 오류가 발생했습니다. 다시 시도해주세요."

print(safe_answer("", "질문"))
# 출력: 먼저 문서를 선택해주세요.
print(safe_answer("문서있음", "점검 주기?"))
# 출력: 답변: 점검 주기?
print(safe_answer("문서있음", "점검 주기?", simulate_error=True))
# 출력: 일시적인 오류가 발생했습니다. 다시 시도해주세요.


# ══════════════════════════════════════════════
# 실습 8. Rate limiting 적용 (케이스 B - 직접 카운팅)
# ══════════════════════════════════════════════

import time

class RateLimiter:
    def __init__(self, limit, window_sec):
        self.limit = limit
        self.window = window_sec
        self.calls = {}  # user_id -> [호출 시각들]

    def allow(self, user_id, now):
        # 윈도우 밖의 오래된 기록 제거
        recent = [t for t in self.calls.get(user_id, []) if now - t < self.window]
        if len(recent) >= self.limit:
            self.calls[user_id] = recent
            return False
        recent.append(now)
        self.calls[user_id] = recent
        return True

limiter = RateLimiter(limit=3, window_sec=60)
base = 1000.0  # 가상의 시작 시각
results = [limiter.allow("u1", base + i) for i in range(5)]
print(results)
# 출력: [True, True, True, False, False]


# ══════════════════════════════════════════════
# 실습 10. 종합 - 제조 Assistant 최종 (케이스 A)
# ══════════════════════════════════════════════

# Step 1~3: 시스템 프롬프트 + 문서 결합 + 멀티턴을 모두 합친다
final_system = "\n".join([
    "너는 작업지시서 기반으로 안내하는 제조 Assistant다.",
    "현장 작업자가 이해하기 쉽게 짧고 명확하게, 존댓말로 답한다.",
    "문서에 있는 내용만으로 답하고, 없으면 모른다고 답한다.",
    "현장 업무와 무관한 질문은 담당 부서 문의를 안내한다.",
])
print("시스템 프롬프트 줄 수:", len(final_system.split("\n")))
# 출력: 시스템 프롬프트 줄 수: 4

# 문서 결합 + 멀티턴 히스토리를 함께 구성
final_hist = []
doc = "작업지시서: 1호기 벨트 교체, 주의-전원 차단 후 작업"
final_hist = chat_turn(final_hist, final_system,
                       make_doc_prompt(doc, "주의사항이 뭐야?"),
                       "전원을 차단한 후 작업하셔야 합니다.")
print(final_hist[-1]["text"])
# 출력: 전원을 차단한 후 작업하셔야 합니다.
