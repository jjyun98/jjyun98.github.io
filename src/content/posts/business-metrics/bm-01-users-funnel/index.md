---
title: '현업 비즈니스 지표 1: 성장률, 활성 유저, 리텐션, 코호트, 퍼널'
published: 2026-12-10
draft: false
description: 'YoY·MoM·CAGR, DAU/WAU/MAU와 Stickiness, N-day·rolling·브래킷 리텐션, 코호트, Churn, CTR·CVR·PUR, 퍼널, AARRR를 분자·분모·기간 관점에서 비교하고 수식, 수치 예시, SQL로 정리했다.'
series: '현업 비즈니스 지표 총정리'
seriesOrder: 1
tags: ['데이터 분석', 'SQL']
---

현업에서 쓰는 지표는 대부분 **비율**이다. 비율은 분자, 분모, 기간 세 가지로 정해진다. 이름이 같아도 회사마다 분모나 기간이 다르면 다른 숫자가 나오고, 이름이 달라도 세 요소가 같으면 같은 지표다. 이 시리즈는 지표를 이름순으로 나열하지 않고, 세 요소 중 무엇이 바뀌면 어떤 지표가 되는지를 따라가며 정리한다.

1편은 유저 수와 그 변화를 다룬다. 성장률, 활성 유저, 리텐션, 코호트, 이탈, 전환율, 퍼널이다. 2편은 매출과 마케팅 비용, 3편은 구독 매출, 수익성, 지표 운영과 해석의 함정을 다룬다.

## 1. 공통 가상 스키마

세 편의 SQL은 모두 아래 세 테이블을 쓴다. 문법은 PostgreSQL 기준이다.

| 테이블 | 열 | 설명 |
|---|---|---|
| `users` | `user_id`, `signup_at`, `channel`, `country` | 가입 시각과 유입 채널 |
| `orders` | `order_id`, `user_id`, `ordered_at`, `amount`, `discount`, `refund_amount`, `status` | 주문 한 건이 한 행. `amount`는 정가 기준 주문 금액 |
| `events` | `event_id`, `user_id`, `event_at`, `event_name` | 앱 행동 로그. `event_name`은 `app_open`, `view_item`, `add_to_cart`, `checkout`, `ad_impression`, `ad_click` 등 |

"활성"은 `events`에 행이 하나라도 있는 상태로 정의한다. 현업에서는 로그인만으로 활성을 인정할지, 핵심 행동(콘텐츠 시청, 장바구니 담기)이 있어야 인정할지를 먼저 정해야 한다. 이 정의가 바뀌면 이후의 모든 지표가 바뀐다.

## 2. 성장률: 기간을 어떻게 맞추는가

### 2.1 MoM과 YoY

성장률은 분자와 분모가 같은 지표이고 **기간만 다른** 두 값을 비교한다.

$$
\text{성장률} = \frac{X_t - X_{t-k}}{X_{t-k}} = \frac{X_t}{X_{t-k}} - 1
$$

$k$가 1개월이면 MoM(month over month), 12개월이면 YoY(year over year)다. 차이는 계절성 처리에 있다. MoM은 바로 앞 달과 비교하므로 변화를 빨리 잡지만, 12월 대목이나 2월의 짧은 일수가 그대로 섞인다. YoY는 같은 달끼리 비교하므로 계절성이 상쇄되지만, 변화가 1년 단위로 늦게 드러난다.

| 월 | 매출(억 원) | MoM | YoY |
|---|---|---|---|
| 2025-12 | 100 | | |
| 2026-11 | 105 | | |
| 2026-12 | 126 | $126/105-1 = 20.0\%$ | $126/100-1 = 26.0\%$ |

12월 MoM 20%는 대부분 연말 효과다. 성장 여부는 YoY 26%로 판단하는 것이 맞다. 일 단위 지표라면 요일 효과도 있어서, 전일 대비(DoD)보다 전주 같은 요일 대비(WoW)를 쓴다.

월 매출을 비교할 때는 **일수**도 맞춘다. 2월(28일)과 3월(31일)을 비교하면 아무 변화가 없어도 3월이 약 10.7% 크다. 일평균으로 나눈 뒤 비교하거나 YoY를 쓴다.

### 2.2 CAGR

여러 해에 걸친 성장은 연평균 성장률(CAGR, compound annual growth rate)로 요약한다. 시작값 $X_0$에서 $n$년 뒤 $X_n$이 되었다면

$$
\text{CAGR} = \left(\frac{X_n}{X_0}\right)^{1/n} - 1
$$

이다. 산술평균이 아니라 기하평균이다. 매출이 100 → 150 → 120으로 움직였다면 연도별 성장률은 +50%, −20%이고 산술평균은 15%다. 그러나 2년 동안 실제로 늘어난 것은 20%뿐이다. CAGR은 $(120/100)^{1/2}-1 = 9.5\%$이고, $100 \times 1.095^2 = 120$으로 실제 끝값을 재현한다. 산술평균 15%로 2년을 키우면 132가 되어 실제와 맞지 않는다.

CAGR은 중간 경로를 무시한다. 100 → 50 → 120도 CAGR이 같다. 변동성을 함께 보고해야 하는 이유다.

```sql
-- 월별 매출과 MoM, YoY
WITH m AS (
  SELECT date_trunc('month', ordered_at) AS month,
         SUM(amount - discount - refund_amount) AS revenue
  FROM orders
  WHERE status = 'paid'
  GROUP BY 1
)
SELECT month,
       revenue,
       revenue / LAG(revenue, 1)  OVER (ORDER BY month) - 1 AS mom,
       revenue / LAG(revenue, 12) OVER (ORDER BY month) - 1 AS yoy
FROM m
ORDER BY month;
```

`LAG(revenue, 12)`는 "12행 앞"이지 "12개월 앞"이 아니다. 매출이 0인 달이 아예 빠져 있으면 엉뚱한 달과 비교한다. 날짜 차원 테이블(`generate_series`)과 조인해 빈 달을 채운 뒤 계산한다.

## 3. 활성 유저: 기간 창의 길이

### 3.1 DAU, WAU, MAU

DAU, WAU, MAU는 분자의 정의(활성 유저 수의 고유값)가 같고 **집계 창의 길이**만 다르다.

$$
\text{DAU}_d = \left|\{u : u \text{가 } d \text{일에 활성}\}\right|,\qquad
\text{MAU}_d = \left|\bigcup_{i=0}^{29} \{u : u \text{가 } d-i \text{일에 활성}\}\right|
$$

MAU는 DAU 30개의 합이 아니다. 같은 사람이 여러 날 들어오면 한 번만 센다. 그래서 MAU는 언제나 그 30일 **평균 DAU**의 30배 이하다.

"월간"은 두 방식이 있다. **달력 월**(11월 1일~30일)은 보고서에 쓰기 쉽지만 월마다 일수가 다르고 월초에는 값이 작다. **이동 창(rolling 30일)**은 매일 같은 길이의 창으로 계산하므로 일별 추이를 그릴 수 있다. 비교할 때는 두 방식을 섞지 않는다.

### 3.2 Stickiness

Stickiness는 DAU를 MAU로 나눈 값이다.

$$
\text{Stickiness} = \frac{\text{평균 DAU}}{\text{MAU}}
$$

분자와 분모가 같은 유저 집단이고 창 길이만 다르므로, 이 비율은 "한 달 활성 유저가 평균 며칠 들어오는가"로 해석된다. 30일 창이면

$$
\frac{\text{평균 DAU}}{\text{MAU}} = \frac{1}{30}\sum_{d} \frac{\text{DAU}_d}{\text{MAU}} = \frac{\text{MAU 1인당 평균 활성 일수}}{30}
$$

이다. 평균 DAU 2만 명, MAU 10만 명이면 Stickiness는 20%이고, 월 활성 유저 한 명이 평균 6일 들어온다는 뜻이다. 메신저는 50%를 넘기도 하고, 여행 예약 앱은 5% 아래가 정상이다. 같은 업종끼리만 비교한다.

```sql
-- 일별 DAU와 이동 30일 MAU, Stickiness
WITH days AS (
  SELECT generate_series(DATE '2026-11-01', DATE '2026-11-30', INTERVAL '1 day')::date AS d
),
act AS (
  SELECT DISTINCT user_id, event_at::date AS d FROM events
)
SELECT days.d,
       (SELECT COUNT(DISTINCT user_id) FROM act WHERE act.d = days.d) AS dau,
       (SELECT COUNT(DISTINCT user_id) FROM act
         WHERE act.d BETWEEN days.d - 29 AND days.d)                  AS mau_rolling,
       (SELECT COUNT(DISTINCT user_id) FROM act WHERE act.d = days.d)::numeric
     / NULLIF((SELECT COUNT(DISTINCT user_id) FROM act
         WHERE act.d BETWEEN days.d - 29 AND days.d), 0)              AS stickiness
FROM days
ORDER BY days.d;
```

`COUNT(DISTINCT ...)`를 창마다 다시 계산해야 하므로 큰 테이블에서는 느리다. 실무에서는 HyperLogLog 같은 근사 고유값 집계나 유저별 마지막 활성일 테이블을 따로 둔다.

## 4. 리텐션: 분모는 고정하고 분자의 기간을 바꾼다

리텐션은 **어떤 시점에 들어온 유저 집단**(분모)이 **이후 특정 기간에 다시 활성**(분자)인 비율이다. 분모를 가입일 기준 코호트로 고정하는 점은 같고, 분자를 세는 기간 정의에 따라 세 가지로 나뉜다.

$$
R(N) = \frac{\left|\{u \in C : u \text{가 기간 } W_N \text{에 활성}\}\right|}{|C|}
$$

| 종류 | 기간 $W_N$ | 성질 |
|---|---|---|
| N-day (classic) | 가입 후 정확히 $N$일째 하루 | 가장 엄격하다. 하루만 빠져도 잔존이 아니다 |
| Rolling (unbounded) | $N$일째 **또는 그 이후** 아무 날 | 가장 관대하다. $N$이 커져도 늦게라도 들어오면 잔존이다 |
| 브래킷 (range) | $N$일이 속한 구간, 예: 7~13일 | 중간. 구간 안에 한 번이라도 들어오면 잔존이다 |

### 4.1 수치 예시

11월 1일 가입자 1,000명이 있다. 그중

- 7일째(11월 8일)에 들어온 사람 150명
- 7~13일 사이에 한 번 이상 들어온 사람 300명
- 7일째 이후 아무 날에나 한 번 이상 들어온 사람 420명

이라면 D7 리텐션은 N-day 15%, 브래킷(7~13일) 30%, rolling 42%가 된다. 같은 "7일 리텐션"이라는 이름으로 15%와 42%가 모두 나올 수 있다. 외부 벤치마크와 비교할 때는 정의부터 확인한다.

![경과 일 축 위에 그린 세 가지 D7 리텐션의 기간. N-day는 7일째 하루로 15%, 브래킷은 7~13일 구간으로 30%, rolling은 7일째 이후 전체로 42%](./figures/fig-bm-retention.svg)

### 4.2 어느 것을 쓰는가

- **N-day**는 매일 쓰는 앱(게임, 메신저)에 맞는다. 날마다 들어오는 습관을 측정한다.
- **브래킷**은 이용 주기가 주 단위인 서비스(장보기, 배달)에 맞는다. 첫 주, 둘째 주처럼 구간을 잡는다.
- **Rolling**은 마지막 관측 시점이 늦을수록 값이 바뀐다. 오늘 계산한 D7 rolling 리텐션은 내일 다시 계산하면 올라갈 수 있다. "아직 이탈하지 않은 비율"로 해석하며, 최근 코호트일수록 관찰 기간이 짧아 과소 추정된다는 점에 주의한다.

N-day 리텐션은 $N$이 커질수록 단조 감소하지 않을 수 있다(D14가 D13보다 높을 수 있다). Rolling 리텐션은 정의상 단조 감소한다.

```sql
-- 가입일 코호트별 D1, D7, D30 N-day 리텐션과 D7 브래킷(7~13일) 리텐션
WITH c AS (
  SELECT user_id, signup_at::date AS cohort_day FROM users
),
a AS (
  SELECT DISTINCT user_id, event_at::date AS d FROM events
),
j AS (
  SELECT c.cohort_day, c.user_id, a.d - c.cohort_day AS day_n
  FROM c LEFT JOIN a USING (user_id)
)
SELECT cohort_day,
       COUNT(DISTINCT user_id) AS cohort_size,
       COUNT(DISTINCT user_id) FILTER (WHERE day_n = 1)::numeric  / COUNT(DISTINCT user_id) AS d1,
       COUNT(DISTINCT user_id) FILTER (WHERE day_n = 7)::numeric  / COUNT(DISTINCT user_id) AS d7,
       COUNT(DISTINCT user_id) FILTER (WHERE day_n = 30)::numeric / COUNT(DISTINCT user_id) AS d30,
       COUNT(DISTINCT user_id) FILTER (WHERE day_n BETWEEN 7 AND 13)::numeric
         / COUNT(DISTINCT user_id) AS d7_bracket
FROM j
GROUP BY cohort_day
ORDER BY cohort_day;
```

`LEFT JOIN`을 쓰는 이유는 한 번도 활성이 없던 가입자도 분모에 남겨야 하기 때문이다. `INNER JOIN`을 쓰면 분모가 "가입 후 활성 기록이 있는 사람"으로 바뀌어 리텐션이 부풀어 오른다. 또 아직 30일이 지나지 않은 코호트는 D30을 계산하면 0에 가깝게 나오므로 결과에서 빼거나 NULL로 둔다.

## 5. 코호트 분석

### 5.1 코호트 표

리텐션을 코호트(가입 월)별로 한 표에 펼친 것이 코호트 표다. 행은 가입 월, 열은 경과 월, 칸은 리텐션이다.

| 가입 월 | 가입자 | M0 | M1 | M2 | M3 |
|---|---|---|---|---|---|
| 2026-08 | 2,000 | 100% | 40% | 30% | 26% |
| 2026-09 | 2,500 | 100% | 38% | 28% | |
| 2026-10 | 4,000 | 100% | 30% | | |
| 2026-11 | 3,000 | 100% | | | |

표를 읽는 방향이 세 가지다.

- **행 방향**: 한 코호트가 시간에 따라 얼마나 남는가. 곡선이 어느 수준에서 평평해지면(위 표의 26% 부근) 그 비율이 서비스의 핵심 유저층이다.
- **열 방향**: 같은 경과 월끼리 코호트를 비교한다. 10월 코호트의 M1이 30%로 떨어졌다. 10월에 대규모 광고로 가입자가 4,000명으로 늘었는데, 광고로 들어온 유저의 질이 낮았다는 신호다.
- **대각선 방향**: 같은 달력 월에 해당하는 칸들이다. 특정 달에 장애나 정책 변경이 있었다면 모든 코호트의 그 달 칸이 함께 떨어진다.

### 5.2 왜 코호트로 나누는가

전체 MAU만 보면 위 10월의 문제가 안 보인다. 가입자가 많이 들어왔으니 MAU는 오히려 오른다. 신규 유입이 리텐션 악화를 가리는 것이다. 코호트 분석은 분모를 "같은 시기에 들어온 사람"으로 고정해서 유입 규모와 잔존율을 분리한다.

코호트 기준은 가입 월 외에도 첫 구매 월, 유입 채널, 첫 사용 기기, 가입 당시 앱 버전 등이 가능하다. 무엇을 기준으로 묶을지는 확인하려는 가설이 정한다.

## 6. Churn: 리텐션의 반대쪽

이탈률(churn rate)은 기간 시작 시점의 유저 중 기간 안에 떠난 비율이다.

$$
\text{Churn}_t = \frac{\text{기간 } t \text{ 동안 이탈한 기존 유저 수}}{\text{기간 } t \text{ 시작 시점의 유저 수}}
$$

분모를 "기간 시작 시점"으로 두는 것이 핵심이다. 기간 중 새로 들어와 기간 안에 떠난 유저는 분자에 넣지 않는 것이 일반적이다. 넣으면 신규 유입이 많을 때 이탈률이 부풀어 오른다.

구독 서비스는 해지가 명시적이라 이탈 시점이 분명하다. 일반 앱은 "명시적 탈퇴"가 드물기 때문에 **비활성 기간**으로 이탈을 정의한다. 예를 들어 "마지막 활성 이후 30일 동안 활성이 없으면 이탈"로 정한다. 이 기준 기간은 서비스의 정상 이용 주기보다 충분히 길어야 한다. 한 달에 한 번 쓰는 가계부 앱에 7일 기준을 쓰면 정상 유저가 이탈로 잡힌다.

월 이탈률이 일정하면 평균 유지 기간과 연결된다. 매달 $c$의 비율로 떠나면 유지 기간은 기하분포를 따르고, 기대값은

$$
E[\text{유지 기간}] = \frac{1}{c}
$$

이다. 월 이탈률 5%이면 평균 20개월 남는다. 월 이탈률을 연 이탈률로 바꿀 때 12를 곱하면 안 된다. 연간 잔존율은 $(1-c)^{12}$이므로 연 이탈률은 $1-(1-0.05)^{12} = 46\%$이고, $12 \times 5\% = 60\%$보다 낮다.

## 7. 전환율: 분모를 바꾸면 이름이 바뀐다

### 7.1 CTR, CVR, PUR 비교

세 지표 모두 "행동한 사람(또는 횟수) ÷ 기회"의 꼴이다. 차이는 분자와 분모가 무엇인가에 있다.

| 지표 | 분자 | 분모 | 단위 |
|---|---|---|---|
| CTR (click-through rate) | 클릭 수 | 노출 수 | 횟수 기준 |
| CVR (conversion rate) | 전환 수 | 클릭 수 또는 방문 수 | 정의에 따라 다름 |
| PUR (paying user rate) | 결제 유저 수 | 활성 유저 수 | 사람 기준 |

$$
\text{CTR} = \frac{\text{클릭}}{\text{노출}},\qquad
\text{CVR} = \frac{\text{전환}}{\text{클릭(또는 세션, 방문자)}},\qquad
\text{PUR} = \frac{\text{결제 유저}}{\text{활성 유저}}
$$

광고 10만 회 노출에 2,000회 클릭이면 CTR 2%, 2,000 클릭 중 60건 구매면 CVR 3%다. 노출 대비 구매율은 $2\% \times 3\% = 0.06\%$로, CTR과 CVR의 곱이다. 이 곱의 구조가 7.2의 퍼널로 이어진다.

CVR은 분모가 가장 흔들리는 지표다. 광고팀은 "클릭 대비 전환", 상품팀은 "상세페이지 방문자 대비 구매", 그로스팀은 "세션 대비 구매"를 CVR이라 부른다. 또 분자와 분모를 **횟수**로 세는지 **사람**으로 세는지도 갈린다. 한 사람이 5번 클릭하고 1번 샀다면 횟수 기준 CVR은 20%, 사람 기준은 100%다.

PUR은 기간을 같이 써야 한다. 일간 PUR(그날 활성 유저 중 그날 결제한 비율)과 월간 PUR(MAU 중 그 달 결제 유저 비율)은 크기가 전혀 다르다. 월간 PUR은 2편의 ARPU 분해에 다시 등장한다.

```sql
-- 2026년 11월 사람 기준 PUR
WITH active AS (
  SELECT DISTINCT user_id FROM events
  WHERE event_at >= '2026-11-01' AND event_at < '2026-12-01'
),
payer AS (
  SELECT DISTINCT user_id FROM orders
  WHERE status = 'paid' AND ordered_at >= '2026-11-01' AND ordered_at < '2026-12-01'
)
SELECT COUNT(p.user_id)::numeric / COUNT(a.user_id) AS pur
FROM active a LEFT JOIN payer p USING (user_id);
```

활성 로그 없이 결제만 있는 유저(예: 웹 결제, 로그 누락)가 있으면 PUR 분자에서 빠진다. 분자가 분모의 부분집합인지 반드시 확인한다.

### 7.2 퍼널

퍼널은 연속된 단계의 전환율을 이어 붙인 것이다. 단계 $k$의 사람 수를 $n_k$라 하면

$$
\frac{n_K}{n_0} = \prod_{k=1}^{K} \frac{n_k}{n_{k-1}}
$$

이다. 전체 전환율은 단계 전환율의 곱이다.

| 단계 | 사람 수 | 단계 전환율 | 처음 대비 |
|---|---|---|---|
| 앱 방문 | 10,000 | | 100% |
| 상품 조회 | 6,000 | 60% | 60% |
| 장바구니 | 1,800 | 30% | 18% |
| 결제 시작 | 900 | 50% | 9% |
| 결제 완료 | 720 | 80% | 7.2% |

곱의 구조에서 두 가지가 나온다. 첫째, 어느 단계를 같은 비율로 개선해도 최종 전환은 같은 비율로 오른다. 장바구니 단계를 30% → 33%(10% 개선)로 올리든 결제 완료를 80% → 88%로 올리든 최종 전환은 7.2% → 7.92%로 같다. 따라서 **개선의 난이도와 비용**으로 우선순위를 정한다. 이미 80%인 단계를 10% 올리는 것보다 30%인 단계를 10% 올리는 쪽이 보통 쉽다. 둘째, 가장 큰 이탈이 일어나는 단계(여기서는 조회 → 장바구니, 70% 이탈)가 첫 조사 대상이다.

퍼널을 셀 때 순서와 시간 창을 정해야 한다. "같은 세션 안에서 순서대로"인지, "7일 안에 순서 무관"인지에 따라 숫자가 크게 다르다. 단계를 건너뛰는 경로(검색 결과에서 바로 장바구니)도 처리 규칙이 필요하다.

```sql
-- 2026년 11월 사람 기준 퍼널 (단계 순서 강제, 가입 후 7일 이내)
WITH s AS (
  SELECT u.user_id,
         MIN(e.event_at) FILTER (WHERE e.event_name = 'view_item')   AS t_view,
         MIN(e.event_at) FILTER (WHERE e.event_name = 'add_to_cart') AS t_cart,
         MIN(e.event_at) FILTER (WHERE e.event_name = 'checkout')    AS t_checkout
  FROM users u
  JOIN events e ON e.user_id = u.user_id
   AND e.event_at <  u.signup_at + INTERVAL '7 days'
  WHERE u.signup_at >= '2026-11-01' AND u.signup_at < '2026-12-01'
  GROUP BY u.user_id
)
SELECT COUNT(*)                                                  AS visited,
       COUNT(t_view)                                             AS viewed,
       COUNT(*) FILTER (WHERE t_cart > t_view)                   AS carted,
       COUNT(*) FILTER (WHERE t_checkout > t_cart AND t_cart > t_view) AS checked_out
FROM s;
```

## 8. AARRR: 지표를 묶는 틀

AARRR는 유저 생애를 다섯 단계로 나누고 각 단계에 대표 지표를 붙이는 틀이다. 지금까지 본 지표가 어디에 들어가는지 정리하면 다음과 같다.

| 단계 | 질문 | 대표 지표 | 이 시리즈 |
|---|---|---|---|
| Acquisition (획득) | 어디서 얼마나 들어오는가 | 신규 가입자, CTR, CPI, CAC | 1편, 2편 |
| Activation (활성화) | 첫 경험에서 핵심 가치를 느끼는가 | 가입 후 첫 핵심 행동 비율, 온보딩 퍼널 | 1편 |
| Retention (유지) | 다시 오는가 | N-day 리텐션, Stickiness, Churn | 1편 |
| Revenue (수익) | 돈을 내는가 | PUR, ARPU, ARPPU, LTV | 2편 |
| Referral (추천) | 다른 사람을 데려오는가 | 초대 수, 바이럴 계수 $K = i \times c$ | 1편 |

바이럴 계수 $K$는 유저 한 명이 보내는 초대 수 $i$와 초대받은 사람의 가입 전환율 $c$의 곱이다. 1인당 평균 5명을 초대하고 그중 10%가 가입하면 $K = 0.5$다. $K < 1$이면 초대만으로는 유저가 계속 늘지 않고, 신규 1명이 결국 $1/(1-K) = 2$명을 만든다.

AARRR는 순서가 있는 퍼널처럼 보이지만 실무에서 우선순위는 대개 **Retention이 먼저**다. 유지가 안 되는 상태에서 획득에 돈을 쓰면 밑 빠진 독에 물 붓기가 된다. 5절의 코호트 곡선이 평평해지는 지점이 있는지 먼저 확인하고, 그 다음에 획득 비용을 늘린다.

## 정리

- 비율 지표는 분자, 분모, 기간으로 정해진다. 이름보다 세 요소의 정의를 먼저 확인한다.
- MoM은 빠르지만 계절성이 섞이고, YoY는 계절성을 상쇄한다. 여러 해의 성장은 기하평균인 CAGR로 요약한다.
- DAU, WAU, MAU는 고유 유저 수를 세는 창의 길이만 다르다. Stickiness(DAU/MAU)는 월 활성 유저의 평균 활성 일수를 30으로 나눈 값이다.
- 리텐션은 분모(코호트)를 고정하고 분자의 기간 정의(N-day, 브래킷, rolling)에 따라 값이 크게 달라진다.
- 코호트 표는 행, 열, 대각선으로 읽으며, 신규 유입이 리텐션 악화를 가리는 문제를 드러낸다.
- 이탈률의 분모는 기간 시작 시점의 유저다. 일정한 월 이탈률 $c$에서 평균 유지 기간은 $1/c$이고, 연 이탈률은 $1-(1-c)^{12}$이다.
- CTR, CVR, PUR은 분모가 노출, 클릭(또는 방문), 활성 유저로 다르다. 퍼널의 전체 전환율은 단계 전환율의 곱이다.
- AARRR는 지표를 묶는 틀이며, 실무 우선순위는 대개 리텐션이 먼저다.

## 참고자료

- Alistair Croll, Benjamin Yoskovitz, *Lean Analytics*, O'Reilly, 2013.
- Dave McClure, "Startup Metrics for Pirates: AARRR!", 2007.
- [PostgreSQL 문서: Window Functions](https://www.postgresql.org/docs/current/tutorial-window.html)
