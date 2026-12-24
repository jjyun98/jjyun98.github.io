---
title: '현업 비즈니스 지표 2: 매출, ARPU, 광고 단가, ROAS와 ROI, LTV'
published: 2026-12-11
draft: false
description: 'GMV와 순매출, AOV, ARPU·ARPPU·ARPDAU와 ARPU = PUR × ARPPU 분해, CPM·CPC·CPA·CPI·CAC, ROAS와 ROI, LTV, LTV/CAC, 회수 기간, 재구매율, RFM을 분자·분모·기간 관점에서 비교하고 수식, 수치 예시, SQL로 정리했다.'
series: '현업 비즈니스 지표 총정리'
seriesOrder: 2
tags: ['데이터 분석', 'SQL']
---

2편은 돈이 들어오는 쪽(매출)과 나가는 쪽(마케팅 비용)을 다룬다. 매출 지표는 "무엇을 매출로 셀 것인가"(분자)와 "누구로 나눌 것인가"(분모)에서 갈라지고, 마케팅 지표는 "비용을 무엇의 개수로 나눌 것인가"에서 갈라진다. 마지막에 두 쪽을 LTV와 CAC로 묶는다.

SQL은 [1편](/posts/bm-01-users-funnel)에서 정의한 `users`, `orders`, `events` 스키마를 그대로 쓴다.

## 1. 매출의 분자: 무엇을 매출로 세는가

### 1.1 GMV와 순매출

같은 거래에서 "매출"이라 부를 수 있는 숫자가 여러 개 나온다.

| 항목 | 정의 | 예시(원) |
|---|---|---|
| GMV (gross merchandise value) | 정가 기준 거래 총액 | 1,000,000 |
| − 할인·쿠폰 | | −100,000 |
| − 취소·환불 | | −50,000 |
| = 순거래액 (net GMV) | 실제로 결제되고 유지된 금액 | 850,000 |
| 플랫폼 순매출 (수수료 10%) | 중개 플랫폼이 실제로 갖는 몫 | 85,000 |

$$
\text{순거래액} = \text{GMV} - \text{할인} - \text{취소·환불}
$$

GMV는 거래 규모, 즉 플랫폼이 얼마나 많은 거래를 일으켰는가를 보여 준다. 그러나 회사의 수입은 아니다. 오픈마켓이나 배달 앱 같은 중개 사업은 판매자에게 받는 **수수료**만 회계상 매출(순액 인식)이고, 직접 재고를 사서 파는 사업은 판매 금액 전체가 매출(총액 인식)이다. 같은 100만 원 거래도 사업 구조에 따라 매출이 100만 원이 되거나 10만 원이 된다.

그래서 GMV 성장과 매출 성장은 따로 본다. 할인 쿠폰을 크게 뿌리면 GMV는 오르지만 순매출은 오히려 줄 수 있다. 위 예에서 쿠폰을 10만 원에서 20만 원으로 늘리고 GMV가 5% 늘어 105만 원이 되었다면, 순거래액은 $1{,}050{,}000 - 200{,}000 - 50{,}000 = 800{,}000$으로 오히려 5만 원 줄었다.

환불은 **언제** 빼는지도 정해야 한다. 주문 시점 기준으로 빼면 지난달 매출이 이번 달에 바뀌고, 환불 시점 기준으로 빼면 이번 달 매출에 지난달 주문의 환불이 섞인다. 이 문제는 [3편](/posts/bm-03-subscription-profit-ops)의 함정 절에서 다시 다룬다.

### 1.2 AOV

객단가(AOV, average order value)는 매출을 주문 수로 나눈 값이다.

$$
\text{AOV} = \frac{\text{매출}}{\text{주문 수}}
$$

분모가 **주문**이라는 점이 이후의 ARPU, ARPPU(분모가 사람)와 다르다. 순거래액 85만 원이 주문 20건에서 나왔다면 AOV는 42,500원이다. 매출은 다음과 같이 세 요소로 나뉜다.

$$
\text{매출} = \text{구매자 수} \times \frac{\text{주문 수}}{\text{구매자 수}} \times \text{AOV}
$$

매출이 늘었을 때 구매자가 늘었는지, 구매 빈도가 늘었는지, 한 번에 많이 샀는지를 이 곱으로 구분한다. 무료배송 기준 금액을 올리면 AOV는 오르지만 주문 빈도가 떨어질 수 있으므로, AOV 하나만으로 정책을 평가하지 않는다.

## 2. 매출의 분모: 누구로 나누는가

### 2.1 ARPU, ARPPU, ARPDAU

세 지표는 분자(기간 매출)가 같고 **분모와 기간**이 다르다.

| 지표 | 분모 | 기간 | 질문 |
|---|---|---|---|
| ARPU (average revenue per user) | 활성 유저 전체 | 보통 월 | 유저 한 명이 평균 얼마를 만드는가 |
| ARPPU (average revenue per paying user) | 결제 유저 | 보통 월 | 돈 내는 사람은 평균 얼마를 내는가 |
| ARPDAU (average revenue per DAU) | 그날의 DAU | 일 | 오늘 들어온 유저 한 명이 평균 얼마를 만드는가 |

$$
\text{ARPU} = \frac{\text{매출}}{\text{MAU}},\qquad
\text{ARPPU} = \frac{\text{매출}}{\text{결제 유저 수}},\qquad
\text{ARPDAU}_d = \frac{\text{매출}_d}{\text{DAU}_d}
$$

ARPU에서 "U"가 가입자 전체인지 활성 유저인지도 회사마다 다르다. 휴면 계정을 분모에 넣으면 ARPU는 낮아진다. 통신사의 ARPU는 보통 가입 회선 기준이고, 앱 서비스의 ARPU는 보통 MAU 기준이다.

### 2.2 ARPU = PUR × ARPPU

ARPU의 분모와 분자 사이에 결제 유저 수를 끼워 넣으면 분해가 나온다.

$$
\text{ARPU} = \frac{\text{매출}}{\text{MAU}}
= \frac{\text{결제 유저}}{\text{MAU}} \times \frac{\text{매출}}{\text{결제 유저}}
= \text{PUR} \times \text{ARPPU}
$$

이 식이 성립하려면 세 지표의 **기간과 유저 정의가 같아야** 한다. 월간 PUR에 일간 ARPPU를 곱하면 맞지 않는다.

| 월 | MAU | 결제 유저 | 매출(만 원) | PUR | ARPPU(원) | ARPU(원) |
|---|---|---|---|---|---|---|
| 10월 | 100,000 | 4,000 | 12,000 | 4.0% | 30,000 | 1,200 |
| 11월 | 100,000 | 5,000 | 12,500 | 5.0% | 25,000 | 1,250 |

11월 ARPU가 4.2% 올랐다. 분해하면 PUR은 25% 올랐고 ARPPU는 17% 떨어졌다. 첫 결제 할인 이벤트로 소액 결제자가 많이 들어온 전형적인 모습이다. ARPU만 보고 "유저당 매출이 올랐다"고 끝내면, 기존 고액 결제자의 지출이 줄었을 가능성을 놓친다. ARPPU 하락이 새로 들어온 소액 결제자 때문인지 기존 결제자의 지출 감소 때문인지는 결제자를 신규·기존으로 나눠 다시 본다.

곱의 분해이므로 로그를 취하면 변화율이 더해진다.

$$
\Delta \ln \text{ARPU} = \Delta \ln \text{PUR} + \Delta \ln \text{ARPPU}
$$

위 예에서 $\ln(1.25) + \ln(0.8333) = 0.2231 - 0.1823 = 0.0408 = \ln(1.0417)$로, ARPU 변화를 두 요인의 기여로 정확히 나눌 수 있다.

```sql
-- 월별 MAU, 결제 유저, 매출, PUR, ARPPU, ARPU
WITH mau AS (
  SELECT date_trunc('month', event_at) AS month, COUNT(DISTINCT user_id) AS mau
  FROM events GROUP BY 1
),
rev AS (
  SELECT date_trunc('month', ordered_at) AS month,
         COUNT(DISTINCT user_id)                    AS payers,
         SUM(amount - discount - refund_amount)     AS revenue
  FROM orders WHERE status = 'paid' GROUP BY 1
)
SELECT month, mau, payers, revenue,
       payers::numeric / mau   AS pur,
       revenue / payers        AS arppu,
       revenue / mau           AS arpu
FROM mau JOIN rev USING (month)
ORDER BY month;
```

### 2.3 평균의 함정

ARPPU는 평균이라서 소수의 고액 결제자에게 크게 끌려간다. 결제자 1,000명 중 999명이 1만 원, 1명이 1,000만 원을 썼다면 ARPPU는 약 2만 원이지만 대표적인 결제자는 1만 원을 쓴다. 중앙값, 상위 1% 매출 비중을 함께 보고한다. 이 문제(웨일)는 3편에서 자세히 다룬다.

## 3. 마케팅 비용의 분모: 비용을 무엇으로 나누는가

### 3.1 CPM, CPC, CPA, CPI, CAC

광고 단가 지표는 분자가 모두 **광고비**이고, 분모가 퍼널의 어느 단계인지만 다르다.

| 지표 | 분모 | 계산 |
|---|---|---|
| CPM (cost per mille) | 노출 1,000회 | 광고비 ÷ 노출 × 1,000 |
| CPC (cost per click) | 클릭 | 광고비 ÷ 클릭 |
| CPI (cost per install) | 앱 설치 | 광고비 ÷ 설치 |
| CPA (cost per action) | 정의한 행동(가입, 구매 등) | 광고비 ÷ 행동 |
| CAC (customer acquisition cost) | 새로 얻은 고객 | 획득에 든 총비용 ÷ 신규 고객 |

분모가 퍼널 아래로 내려갈수록 단가는 비싸진다. 1편의 CTR, CVR과 연결하면

$$
\text{CPC} = \frac{\text{광고비}}{\text{클릭}} = \frac{\text{광고비}/\text{노출}}{\text{클릭}/\text{노출}} = \frac{\text{CPM}/1000}{\text{CTR}},\qquad
\text{CPA} = \frac{\text{CPC}}{\text{CVR}}
$$

이다. 광고비 500만 원으로 100만 회 노출, 클릭 1만 회, 구매 300건이면 CPM 5,000원, CTR 1%, CPC 500원, CVR 3%, CPA 약 16,667원이다. CPA가 높을 때 원인이 노출 단가(CPM)인지, 소재의 클릭률(CTR)인지, 랜딩 이후의 전환(CVR)인지 이 분해로 나눈다.

![노출 100만 회, 클릭 1만 회, 구매 300건으로 내려가는 퍼널과 각 단계의 단가. CPM 5,000원, CPC 500원, CPA 약 16,667원](./figures/fig-bm-ad-funnel.svg)

### 3.2 CPA와 CAC는 무엇이 다른가

CPA는 **특정 광고 캠페인**의 비용을 그 캠페인이 만든 행동 수로 나눈다. CAC는 **고객 획득 전체**의 비용, 즉 광고비뿐 아니라 마케팅 인건비, 에이전시 수수료, 영업 비용, 프로모션 비용까지 분자에 넣고, 분모는 그 기간의 **신규 고객 전체**(유료 광고 외 자연 유입 포함 여부는 정의에 따라)다.

$$
\text{Blended CAC} = \frac{\text{획득 총비용}}{\text{전체 신규 고객}},\qquad
\text{Paid CAC} = \frac{\text{유료 마케팅 비용}}{\text{유료 채널 신규 고객}}
$$

| 항목 | 값 |
|---|---|
| 광고비 | 4,000만 원 |
| 마케팅 인건비·도구 | 1,000만 원 |
| 유료 채널 신규 고객 | 2,000명 |
| 자연 유입 신규 고객 | 3,000명 |

Paid CAC는 $5{,}000\text{만} / 2{,}000 = 25{,}000$원, Blended CAC는 $5{,}000\text{만} / 5{,}000 = 10{,}000$원이다. 자연 유입을 분모에 넣는 Blended CAC는 광고 효율을 좋아 보이게 만든다. 광고 예산을 늘릴지 판단할 때는 Paid CAC를, 그중에서도 추가 1원이 만드는 고객 수(한계 CAC)를 본다. 광고 단가는 예산을 늘릴수록 대개 오른다.

CPI와 CAC의 차이도 같은 맥락이다. 설치한 사람이 모두 고객은 아니다. 설치 후 가입률이 50%, 가입 후 첫 구매율이 20%라면 CPI 2,000원은 첫 구매 고객 기준 $2{,}000 / (0.5 \times 0.2) = 20{,}000$원이 된다.

## 4. 수익률: ROAS와 ROI

두 지표 모두 "벌어들인 것 ÷ 쓴 것"이지만 분자가 다르다.

$$
\text{ROAS} = \frac{\text{광고 기여 매출}}{\text{광고비}},\qquad
\text{ROI} = \frac{\text{이익} - \text{투자 비용}}{\text{투자 비용}}
$$

ROAS의 분자는 **매출**, ROI의 분자는 **이익**이다. 이 차이 때문에 ROAS가 100%를 넘어도 손해일 수 있다.

광고비 1,000만 원으로 매출 3,000만 원을 만들었다. ROAS는 300%다. 상품 원가율이 60%, 배송비와 결제 수수료가 매출의 15%라면 광고 전 이익은 $3{,}000 \times (1 - 0.60 - 0.15) = 750$만 원이다. 광고비를 빼면 $-250$만 원이고 ROI는 $-25\%$다.

손익이 0이 되는 ROAS(손익분기 ROAS)는 매출 1원당 남는 비율의 역수다.

$$
\text{손익분기 ROAS} = \frac{1}{1 - \text{변동비율}} = \frac{1}{\text{공헌이익률}}
$$

위 예에서 변동비율이 75%이므로 손익분기 ROAS는 $1/0.25 = 400\%$다. ROAS 300%는 이 기준에 못 미친다. 마진이 낮은 업종일수록 손익분기 ROAS가 높다. 공헌이익률은 3편에서 다시 정의한다.

ROAS는 **기여(attribution)** 정의에도 크게 흔들린다. 광고를 본 뒤 7일 안에 산 구매를 모두 광고 덕으로 칠지(뷰스루), 클릭한 경우만 칠지, 여러 광고를 거친 구매를 마지막 클릭에 몰아 줄지 나눠 줄지에 따라 같은 캠페인의 ROAS가 몇 배씩 차이 난다. 또 광고가 없었어도 샀을 사람의 구매가 섞여 있으므로, 광고의 진짜 효과는 광고를 끈 대조군과 비교하는 증분 실험(incrementality test)으로 확인한다.

```sql
-- 유입 채널별 가입 후 30일 매출 (채널별 ROAS의 분자; 분모인 광고비는 별도 테이블)
SELECT u.channel,
       COUNT(DISTINCT u.user_id)                                  AS signups,
       COALESCE(SUM(o.amount - o.discount - o.refund_amount), 0)  AS revenue_30d
FROM users u
LEFT JOIN orders o
  ON o.user_id = u.user_id
 AND o.status = 'paid'
 AND o.ordered_at < u.signup_at + INTERVAL '30 days'
WHERE u.signup_at >= '2026-11-01' AND u.signup_at < '2026-12-01'
GROUP BY u.channel;
```

## 5. LTV: 시간 축을 끝까지 늘린 ARPU

### 5.1 정의

고객 생애 가치(LTV, lifetime value)는 고객 한 명이 이탈할 때까지 만들어 내는 이익의 합이다. ARPU가 "한 달"의 매출이라면 LTV는 기간을 **생애 전체**로 늘린 것이다.

가장 단순한 공식은 월 ARPU, 매출 대비 이익률(공헌이익률) $m$, 월 이탈률 $c$가 일정하다고 가정한다. 1편에서 본 대로 평균 유지 기간이 $1/c$이므로

$$
\text{LTV} = \frac{\text{ARPU} \times m}{c}
$$

이다. 월 ARPU 2만 원, 공헌이익률 40%, 월 이탈률 5%이면 $\text{LTV} = 20{,}000 \times 0.4 / 0.05 = 160{,}000$원이다.

할인율 $d$(월)를 반영하면, $t$개월째 잔존 확률이 $(1-c)^{t}$이므로

$$
\text{LTV} = \sum_{t=0}^{\infty} \frac{\text{ARPU} \cdot m \cdot (1-c)^{t}}{(1+d)^{t}}
= \text{ARPU} \cdot m \cdot \frac{1+d}{d + c}
$$

이다. $d=0$이면 $(1+d)/(d+c) = 1/c$가 되어 앞의 단순 공식과 같아진다. 월 할인율 1%를 넣으면 $\text{ARPU} \cdot m = 8{,}000$원이므로 $8{,}000 \times 1.01 / 0.06 \approx 134{,}667$원으로 줄어든다. 먼 미래의 이익일수록 덜 쳐주기 때문이다.

### 5.2 공식의 한계와 코호트 기반 LTV

일정한 이탈률 가정은 대부분의 서비스에서 맞지 않는다. 1편의 코호트 곡선처럼 이탈은 초기에 많고 시간이 지날수록 줄어든다. 초기 이탈률을 쓰면 LTV를 과소 추정하고, 안정기 이탈률을 쓰면 과대 추정한다. 또 $c$가 작아질수록 $1/c$가 폭발하므로, 월 이탈률 1%를 넣으면 평균 유지 기간이 100개월이 되어 비현실적인 LTV가 나온다.

실무에서는 코호트별 누적 매출을 그대로 쓴다. 가입 코호트의 유저 1인당 누적 매출을 경과 월별로 계산하고, 12개월이나 24개월 같은 **고정 기간 LTV**로 잘라 보고한다.

| 경과 월 | 1인당 월 매출(원) | 1인당 누적 매출(원) |
|---|---|---|
| M0 | 8,000 | 8,000 |
| M1 | 3,200 | 11,200 |
| M2 | 2,400 | 13,600 |
| ... | ... | ... |
| M11 | 1,500 | 30,100 |

이 표의 12개월 누적 매출 30,100원에 공헌이익률을 곱한 값이 12개월 LTV다. 1인당 월 매출은 잔존율과 잔존자의 ARPU를 모두 반영하므로 이탈률을 따로 가정하지 않아도 된다.

```sql
-- 가입 월 코호트별, 경과 월별 1인당 누적 매출
WITH c AS (
  SELECT user_id, date_trunc('month', signup_at) AS cohort FROM users
),
size AS (
  SELECT cohort, COUNT(*) AS n FROM c GROUP BY cohort
),
r AS (
  SELECT c.cohort,
         (EXTRACT(YEAR FROM age(date_trunc('month', o.ordered_at), c.cohort)) * 12
          + EXTRACT(MONTH FROM age(date_trunc('month', o.ordered_at), c.cohort)))::int AS m,
         SUM(o.amount - o.discount - o.refund_amount) AS revenue
  FROM c JOIN orders o USING (user_id)
  WHERE o.status = 'paid'
  GROUP BY 1, 2
)
SELECT r.cohort, r.m,
       SUM(r.revenue) OVER (PARTITION BY r.cohort ORDER BY r.m) / s.n AS cum_rev_per_user
FROM r JOIN size s USING (cohort)
ORDER BY r.cohort, r.m;
```

분모 `s.n`이 코호트 **전체 가입자**라는 점이 중요하다. 구매자 수로 나누면 구매자 LTV가 되어 가입자 단위 CAC와 비교할 수 없다. 분자와 분모의 단위가 CAC와 같아야 6절의 비교가 성립한다.

## 6. LTV/CAC와 회수 기간

### 6.1 LTV/CAC

LTV/CAC는 고객 한 명을 데려오는 데 쓴 돈이 생애 동안 몇 배로 돌아오는가다.

$$
\frac{\text{LTV}}{\text{CAC}}
$$

흔히 3 이상을 건강한 수준으로 본다. 1보다 작으면 고객을 얻을수록 손해이고, 5를 크게 넘으면 성장 투자를 덜 하고 있다는 뜻일 수 있다. 5.1의 LTV 160,000원과 Paid CAC 25,000원이면 6.4다.

이 비율은 분자와 분모의 정의가 맞아야 의미가 있다.

- LTV는 **이익** 기준(공헌이익률 반영)이어야 한다. 매출 LTV를 쓰면 비율이 2~3배 부풀어 오른다.
- 분모가 같은 단위여야 한다. Paid CAC에는 유료 채널 코호트의 LTV를 짝지운다. 자연 유입 고객이 섞인 LTV는 대개 더 높다.
- 기간을 맞춘다. 무한 생애 LTV와 이번 달 CAC를 비교하면 불확실한 미래 이익과 확정된 현재 비용을 같은 무게로 놓게 된다.

### 6.2 회수 기간 (Payback period)

회수 기간은 CAC를 고객이 매달 만드는 이익으로 갚는 데 걸리는 개월 수다.

$$
\text{Payback (개월)} = \frac{\text{CAC}}{\text{월 ARPU} \times m}
$$

CAC 25,000원, 월 ARPU 2만 원, 공헌이익률 40%이면 $25{,}000 / 8{,}000 \approx 3.1$개월이다. LTV/CAC가 "결국 얼마나 버는가"라면 회수 기간은 "얼마나 빨리 돈이 돌아오는가"다. 현금이 부족한 회사는 LTV/CAC가 높아도 회수 기간이 길면 성장 속도를 감당하지 못한다. 고객을 늘릴수록 현금이 먼저 빠져나가기 때문이다.

이 공식도 이탈을 무시한다. 코호트 누적 이익이 CAC를 넘는 첫 달을 찾는 쪽이 정확하다. 5.2의 표에서 공헌이익률 40%라면 누적 이익이 25,000원을 넘는 시점, 즉 누적 매출이 62,500원을 넘는 달이 회수 시점이다. 12개월 누적 매출이 30,100원에 그치므로 이 코호트는 1년 안에 CAC를 회수하지 못한다. 평균 ARPU로 계산한 3.1개월과 크게 다르다. 단순 공식이 초기 이탈을 반영하지 못해서 생긴 차이다.

## 7. 재구매와 RFM: 고객을 나눠 보기

### 7.1 재구매율

재구매율도 분모와 기간 정의가 여러 가지다.

$$
\text{재구매율} = \frac{\text{기간 안에 2회 이상 구매한 고객}}{\text{기간 안에 1회 이상 구매한 고객}}
$$

이 정의는 기간을 길게 잡을수록 자동으로 높아진다. 비교 가능한 정의는 **첫 구매 코호트** 기준이다.

$$
\text{N일 재구매율} = \frac{\text{첫 구매 후 N일 안에 다시 구매한 고객}}{\text{첫 구매 고객}}
$$

10월 첫 구매 고객 2,000명 중 30일 안에 다시 산 고객이 500명이면 30일 재구매율은 25%다. 1편의 리텐션과 같은 구조이며, 활성 대신 구매를 사건으로 쓴 것이다. 30일이 지나지 않은 최근 코호트는 계산에서 뺀다.

```sql
-- 첫 구매 월 코호트별 30일 재구매율
WITH firsts AS (
  SELECT user_id, MIN(ordered_at) AS first_at
  FROM orders WHERE status = 'paid' GROUP BY user_id
)
SELECT date_trunc('month', f.first_at) AS cohort,
       COUNT(*)                         AS first_buyers,
       COUNT(*) FILTER (WHERE EXISTS (
         SELECT 1 FROM orders o
         WHERE o.user_id = f.user_id AND o.status = 'paid'
           AND o.ordered_at >  f.first_at
           AND o.ordered_at <= f.first_at + INTERVAL '30 days'
       ))::numeric / COUNT(*)           AS repurchase_30d
FROM firsts f
WHERE f.first_at < now() - INTERVAL '30 days'
GROUP BY 1
ORDER BY 1;
```

### 7.2 RFM

RFM은 고객을 세 축으로 점수화해 나눈다.

| 축 | 정의 | 높을수록 좋은가 |
|---|---|---|
| R (Recency) | 기준일로부터 마지막 구매까지 경과 일수 | 작을수록 좋다 |
| F (Frequency) | 기간 안의 구매 횟수 | 클수록 좋다 |
| M (Monetary) | 기간 안의 구매 금액 합 | 클수록 좋다 |

각 축을 분위수로 1~5점(또는 1~3점)으로 나누고 조합해 세그먼트를 만든다. R=5, F=5, M=5는 최우수 고객, R=1이면서 F와 M이 높은 고객은 "예전에 많이 샀지만 최근 끊긴" 이탈 위험 우수 고객이다. 이 세그먼트는 재방문 쿠폰의 1순위 대상이다.

F와 M은 상관이 높아서 둘을 따로 점수화해도 정보가 많이 늘지 않는다. M 대신 AOV를 쓰면 "자주 사는가"와 "한 번에 많이 사는가"를 분리할 수 있다. 또 분위수 점수는 상대 순위라서, 전체 고객의 구매가 줄어도 점수 분포는 그대로다. 세그먼트 크기의 변화를 볼 때는 절대 기준(예: 최근 30일 이내 구매)을 함께 쓴다.

```sql
-- 2026-12-01 기준 최근 1년 RFM 점수 (각 축 5분위)
WITH base AS (
  SELECT user_id,
         DATE '2026-12-01' - MAX(ordered_at)::date        AS recency_days,
         COUNT(*)                                          AS frequency,
         SUM(amount - discount - refund_amount)            AS monetary
  FROM orders
  WHERE status = 'paid'
    AND ordered_at >= DATE '2025-12-01' AND ordered_at < DATE '2026-12-01'
  GROUP BY user_id
)
SELECT user_id, recency_days, frequency, monetary,
       6 - NTILE(5) OVER (ORDER BY recency_days) AS r,  -- 최근일수록 5
       NTILE(5) OVER (ORDER BY frequency)        AS f,
       NTILE(5) OVER (ORDER BY monetary)         AS m
FROM base;
```

구매 횟수처럼 같은 값이 많은 열에 `NTILE`을 쓰면 같은 횟수(예: 1회)인 고객이 서로 다른 점수를 받는다. 동점을 같은 점수로 두려면 `PERCENT_RANK`로 분위를 계산한 뒤 구간을 나눈다.

## 정리

- GMV는 거래 규모이고 매출이 아니다. 순거래액은 할인과 환불을 뺀 값이고, 중개 사업의 회계상 매출은 수수료다. 할인을 늘리면 GMV가 올라도 순매출은 줄 수 있다.
- AOV는 주문당, ARPU는 활성 유저당, ARPPU는 결제 유저당, ARPDAU는 일 활성 유저당 매출이다. 기간과 유저 정의가 같으면 $\text{ARPU} = \text{PUR} \times \text{ARPPU}$로 분해된다.
- CPM, CPC, CPI, CPA, CAC는 분자(비용)가 같고 분모가 퍼널의 다른 단계다. $\text{CPC} = (\text{CPM}/1000)/\text{CTR}$, $\text{CPA} = \text{CPC}/\text{CVR}$이다. CAC는 광고 외 비용까지 포함하며 Paid와 Blended를 구분한다.
- ROAS는 매출 기준, ROI는 이익 기준이다. 손익분기 ROAS는 공헌이익률의 역수이며, ROAS가 100%를 넘어도 손해일 수 있다.
- 단순 LTV 공식 $\text{ARPU} \cdot m / c$는 일정한 이탈률을 가정한다. 실무에서는 코호트 1인당 누적 매출로 고정 기간 LTV를 계산한다.
- LTV/CAC는 이익 기준 LTV와 같은 단위의 CAC로 계산해야 한다. 회수 기간은 코호트 누적 이익이 CAC를 넘는 시점으로 구한다.
- 재구매율은 첫 구매 코호트 기준으로 계산해야 비교할 수 있다. RFM은 최근성, 빈도, 금액으로 고객을 나누며 분위 점수가 상대 순위라는 점에 주의한다.

## 참고자료

- Alistair Croll, Benjamin Yoskovitz, *Lean Analytics*, O'Reilly, 2013.
- Peter Fader, *Customer Centricity*, Wharton Digital Press, 2012.
- Arthur Hughes, *Strategic Database Marketing*, McGraw-Hill, 2005.
- [PostgreSQL 문서: Window Functions](https://www.postgresql.org/docs/current/functions-window.html)
