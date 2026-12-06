---
title: '시계열 분석 - AR, MA, ARMA 모형'
published: 2022-10-10
draft: false
description: '자기회귀 AR(p)와 이동평균 MA(q) 모형의 정상성·가역성 조건, 이론적 ACF와 PACF, AR과 MA의 쌍대성, ARMA(p,q) 모형과 ARMA(1,1)의 성질을 시뮬레이션으로 정리한다.'
series: '시계열 분석'
seriesOrder: 6
tags: ['시계열', 'R']
---

『SAS/ETS를 이용한 시계열분석』(조신섭·손영숙·성병찬)과 전북대학교 이영미 교수님 강의의 6장을 정리했다. 5편에서 정상 과정은 백색잡음의 무한 가중합(선형과정)이라고 했다. ARMA 모형은 이 무한한 가중치를 **적은 수의 모수**로 표현한다.

```r title="환경 설정"
library(tidyverse)
library(forecast)
library(patchwork)
theme_set(theme_minimal(base_size = 12))

# 이론적 ACF·PACF를 막대그래프로 그리는 함수
theory_plot <- function(ar = numeric(), ma = numeric(), lag.max = 12, title = "") {
  acf <- ARMAacf(ar = ar, ma = ma, lag.max = lag.max)[-1]
  pacf <- ARMAacf(ar = ar, ma = ma, lag.max = lag.max, pacf = TRUE)
  tibble(lag = rep(1:lag.max, 2), value = c(acf, pacf),
         type = rep(c("ACF", "PACF"), each = lag.max)) |>
    ggplot(aes(lag, value)) +
    geom_hline(yintercept = 0) +
    geom_segment(aes(xend = lag, yend = 0), linewidth = 1.2, color = "steelblue") +
    facet_wrap(~type) +
    scale_x_continuous(breaks = seq(0, lag.max, 2)) +
    coord_cartesian(ylim = c(-1, 1)) +
    labs(title = title, x = "lag", y = NULL)
}
```

`ARMAacf()`는 모수만으로 이론적인 ACF·PACF를 계산한다. 표본에서 나온 SACF·SPACF를 이 이론적 모양과 비교하는 것이 8편 모형 식별의 핵심이다.

## 부호 표기에 대한 주의

교재와 강의는 MA 항을 **빼는** 형태로 쓴다.

$$
Z_t - \mu = \epsilon_t - \theta_1 \epsilon_{t-1} - \cdots - \theta_q \epsilon_{t-q}
$$

R의 `arima()`, `Arima()`, `arima.sim()`, `ARMAacf()`는 **더하는** 형태 $\epsilon_t + \theta_1 \epsilon_{t-1} + \cdots$를 쓴다. 그래서 교재의 $\theta$를 R에 넣을 때는 부호를 바꿔야 한다(`ma = -theta`). AR 항은 양쪽 모두 $\phi_1 Z_{t-1}$을 더하는 형태로 같다.

## 1. 자기회귀모형 AR(p)

현재 값을 과거 $p$개 값의 선형결합과 백색잡음으로 나타낸다.

$$
Z_t - \mu = \phi_1 (Z_{t-1} - \mu) + \cdots + \phi_p (Z_{t-p} - \mu) + \epsilon_t, \qquad \epsilon_t \sim WN(0, \sigma^2)
$$

후진연산자로 쓰면 $\phi(B)(Z_t - \mu) = \epsilon_t$, $\phi(B) = 1 - \phi_1 B - \cdots - \phi_p B^p$이다. 상수항으로 쓰면 $Z_t = \delta + \phi_1 Z_{t-1} + \cdots + \epsilon_t$이고 $\delta = (1 - \phi_1 - \cdots - \phi_p)\mu$다.

### AR(1)

$$
Z_t - \mu = \phi (Z_{t-1} - \mu) + \epsilon_t
$$

과거로 계속 대입하면 선형과정이 된다.

$$
Z_t - \mu = \epsilon_t + \phi \epsilon_{t-1} + \phi^2 \epsilon_{t-2} + \cdots = \sum_{j=0}^{\infty} \phi^j \epsilon_{t-j}
$$

- **정상성 조건**: $\sum \phi^{2j} < \infty \iff |\phi| < 1$. 특성방정식 $1 - \phi B = 0$의 근 $B = 1/\phi$의 절댓값이 1보다 크다는 것과 같다.
- 분산: $\gamma_0 = \dfrac{\sigma^2}{1 - \phi^2}$
- ACF: $\gamma_k = \phi \gamma_{k-1}$이므로 $\rho_k = \phi^k$. 지수적으로 감소한다. $\phi < 0$이면 부호를 번갈아 바꾸며 감소한다.
- PACF: $\phi_{11} = \phi$, $\phi_{kk} = 0 \;(k \ge 2)$. **시차 1 이후 절단**된다.

```r w=9 h=5.5
theory_plot(ar = 0.6, title = "AR(1): phi = 0.6") / theory_plot(ar = -0.6, title = "AR(1): phi = -0.6")
```

![AR(1)의 이론적 ACF와 PACF](./images/ts06-01.png)

```r w=9 h=3.2
set.seed(1)
tibble(t = 1:100,
       `phi = 0.5` = as.numeric(arima.sim(list(ar = 0.5), n = 100)),
       `phi = -0.5` = as.numeric(arima.sim(list(ar = -0.5), n = 100))) |>
  pivot_longer(-t) |>
  ggplot(aes(t, value)) +
  geom_hline(yintercept = 0, color = "grey60") +
  geom_line(color = "steelblue") +
  facet_wrap(~name) +
  labs(x = "t", y = NULL)
```

![phi = 0.5와 -0.5인 AR(1) 시계열](./images/ts06-02.png)

$\phi > 0$이면 비슷한 값이 이어져 천천히 오르내리고, $\phi < 0$이면 위아래로 번갈아 튄다.

### AR(2)

$$
Z_t - \mu = \phi_1 (Z_{t-1} - \mu) + \phi_2 (Z_{t-2} - \mu) + \epsilon_t
$$

- **정상성 조건**: $1 - \phi_1 B - \phi_2 B^2 = 0$의 두 근의 절댓값이 모두 1보다 크다. 이는 다음과 같다.

$$
\phi_1 + \phi_2 < 1, \qquad \phi_2 - \phi_1 < 1, \qquad -1 < \phi_2 < 1
$$

- ACF: $\rho_k = \phi_1 \rho_{k-1} + \phi_2 \rho_{k-2}$ (Yule-Walker), $\rho_1 = \dfrac{\phi_1}{1 - \phi_2}$, $\rho_2 = \dfrac{\phi_1^2}{1 - \phi_2} + \phi_2$. 예를 들어 $(\phi_1, \phi_2) = (0.5, 0.3)$이면 $\rho_1 = 0.714$, $\rho_2 = 0.657$이고 `ARMAacf()`와 일치한다. 특성근이 실수면 지수적으로, 복소수면 **감쇠하는 사인 곡선** 모양으로 줄어든다.
- PACF: 시차 2 이후 절단, $\phi_{22} = \phi_2$.

```r w=9 h=5.5
theory_plot(ar = c(0.8, -0.7), title = "AR(2): phi1 = 0.8, phi2 = -0.7 (complex roots)") /
  theory_plot(ar = c(0.5, 0.3), title = "AR(2): phi1 = 0.5, phi2 = 0.3 (real roots)")
```

![AR(2)의 이론적 ACF와 PACF](./images/ts06-03.png)

### AR(p)

정상성 조건은 $\phi(B) = 0$의 모든 근이 단위원 밖에 있는 것이다. 자기공분산은 $k \ge 1$에서 Yule-Walker 방정식을 만족한다.

$$
\rho_k = \phi_1 \rho_{k-1} + \phi_2 \rho_{k-2} + \cdots + \phi_p \rho_{k-p}
$$

ACF는 지수적 감소나 감쇠 사인 곡선이 섞인 모양으로 서서히 줄고, **PACF는 시차 $p$ 이후 절단**된다.

## 2. 이동평균모형 MA(q)

$$
Z_t - \mu = \epsilon_t - \theta_1 \epsilon_{t-1} - \cdots - \theta_q \epsilon_{t-q} = \theta(B) \epsilon_t
$$

유한한 선형과정이므로 모수 값과 상관없이 **항상 정상**이다.

### MA(1)

$$
Z_t - \mu = \epsilon_t - \theta \epsilon_{t-1}
$$

- 분산: $\gamma_0 = (1 + \theta^2)\sigma^2$
- ACF: $\gamma_1 = Cov(\epsilon_t - \theta\epsilon_{t-1}, \epsilon_{t+1} - \theta\epsilon_t) = -\theta\sigma^2$이므로

$$
\rho_1 = \frac{-\theta}{1 + \theta^2}, \qquad \rho_k = 0 \;\; (k \ge 2)
$$

**시차 1 이후 절단**된다. $|\rho_1| \le 0.5$이다.

- PACF: $\phi_{kk} = \dfrac{-\theta^k (1 - \theta^2)}{1 - \theta^{2(k+1)}}$. 지수적으로 감소한다.

### 가역성

$\theta$와 $1/\theta$는 같은 $\rho_1$을 준다($\theta = 0.5$와 $2$ 모두 $\rho_1 = -0.4$). 하나의 ACF에 모형이 둘 대응하므로 하나를 골라야 한다. $|\theta| < 1$이면 MA(1)을 과거 관측값의 무한 AR로 바꿔 쓸 수 있다.

$$
\epsilon_t = Z_t + \theta Z_{t-1} + \theta^2 Z_{t-2} + \cdots \quad (\mu = 0)
$$

이것을 **가역성**이라 한다. 관측할 수 없는 오차 $\epsilon_t$를 관측값으로 복원할 수 있어야 잔차를 계산하고 예측할 수 있으므로, MA 모형은 가역 조건 $\theta(B) = 0$의 근이 단위원 밖에 있도록 한다.

```r w=9 h=5.5
# 교재의 theta = 0.6, -0.6 → R에서는 ma = -0.6, 0.6
theory_plot(ma = -0.6, title = "MA(1): theta = 0.6 (textbook sign)") /
  theory_plot(ma = 0.6, title = "MA(1): theta = -0.6 (textbook sign)")
```

![MA(1)의 이론적 ACF와 PACF](./images/ts06-04.png)

### MA(2)와 MA(q)

$$
\rho_1 = \frac{-\theta_1 + \theta_1\theta_2}{1 + \theta_1^2 + \theta_2^2}, \qquad \rho_2 = \frac{-\theta_2}{1 + \theta_1^2 + \theta_2^2}, \qquad \rho_k = 0 \;(k \ge 3)
$$

가역 조건은 AR(2) 정상 조건과 같은 꼴이다: $\theta_1 + \theta_2 < 1$, $\theta_2 - \theta_1 < 1$, $-1 < \theta_2 < 1$. MA($q$)의 일반형은 다음과 같고 **ACF는 시차 $q$ 이후 절단**, PACF는 서서히 감소한다.

$$
\gamma_0 = \sigma^2\Big(1 + \sum_{i=1}^q \theta_i^2\Big), \qquad
\rho_k = \frac{-\theta_k + \theta_1\theta_{k+1} + \cdots + \theta_{q-k}\theta_q}{1 + \theta_1^2 + \cdots + \theta_q^2} \;\; (1 \le k \le q), \qquad \rho_k = 0 \;\; (k > q)
$$

## 3. AR과 MA의 쌍대성

AR과 MA는 서로 거울이다. 정상인 AR($p$)는 MA($\infty$)로, 가역인 MA($q$)는 AR($\infty$)로 바꿔 쓸 수 있다. AR은 정상성 조건이 필요하고 가역성은 항상 만족하며, MA는 반대로 가역성 조건이 필요하고 정상성은 항상 만족한다. 그래서 ACF와 PACF의 역할이 뒤바뀐다(AR은 PACF가 절단, MA는 ACF가 절단). 자세한 대비는 6절의 표에 정리했다.

## 4. ARMA(p, q)

AR과 MA를 함께 쓰면 적은 모수로 더 다양한 ACF를 만들 수 있다.

$$
\phi(B)(Z_t - \mu) = \theta(B)\epsilon_t
$$

- 정상성: $\phi(B) = 0$의 근이 단위원 밖, 가역성: $\theta(B) = 0$의 근이 단위원 밖
- $\phi(B)$와 $\theta(B)$가 공통 인수를 가지면 약분되어 더 작은 모형이 된다. 공통 인수가 없어야 한다.
- 평균: $\mu = \dfrac{\delta}{1 - \phi_1 - \cdots - \phi_p}$

ARMA($p, q$)의 ACF는 시차 $k > q$에서 AR 부분과 같은 차분방정식을 따른다.

$$
\rho_k = \phi_1 \rho_{k-1} + \cdots + \phi_p \rho_{k-p}, \qquad k > q
$$

### ARMA(1, 1)

$$
Z_t - \mu = \phi (Z_{t-1} - \mu) + \epsilon_t - \theta \epsilon_{t-1}
$$

$$
\gamma_0 = \frac{1 + \theta^2 - 2\phi\theta}{1 - \phi^2}\sigma^2, \qquad
\rho_1 = \frac{(\phi - \theta)(1 - \phi\theta)}{1 + \theta^2 - 2\phi\theta}, \qquad
\rho_k = \phi \rho_{k-1} \;\; (k \ge 2)
$$

시차 1의 값은 $\phi$와 $\theta$가 함께 정하고, 그 뒤로는 AR(1)처럼 $\phi$배씩 줄어든다. 예를 들어 $\phi = 0.8$, $\theta = -0.7$(R에서 `ma = 0.7`)이면 $\rho_1 = 0.897$, $\rho_2 = 0.8\rho_1 = 0.717$이고 `ARMAacf()`의 값과 같다. 같은 $\phi$라도 $\theta = 0.7$이면 $\rho_1 = 0.119$로 크게 달라지므로 두 모수가 시차 1을 함께 정한다. $\phi = \theta$이면 $\phi(B)$와 $\theta(B)$가 같은 인수를 가져 약분되고 $Z_t - \mu = \epsilon_t$, 곧 백색잡음이 된다. ACF와 PACF 모두 절단되지 않으므로 표본 그림만으로 ARMA(1,1)을 AR(2)나 MA(2)와 구별하기 어렵다. 이때는 8편의 AIC·BIC로 비교한다.

```r w=9 h=5.5
# 교재 표기 (phi, theta) = (-0.5, 0.3)과 (0.8, -0.7) → R의 ma는 부호 반대
theory_plot(ar = -0.5, ma = -0.3, title = "ARMA(1,1): phi = -0.5, theta = 0.3") /
  theory_plot(ar = 0.8, ma = 0.7, title = "ARMA(1,1): phi = 0.8, theta = -0.7")
```

![ARMA(1,1)의 이론적 ACF와 PACF](./images/ts06-05.png)

## 5. 시뮬레이션 자료의 SACF·SPACF

```r w=9 h=8.5
set.seed(123)
sim_acf <- function(model, n = 200, title) {
  z <- arima.sim(model, n = n)
  (ggAcf(z, lag.max = 20) + labs(title = paste(title, "- SACF"))) |
    (ggPacf(z, lag.max = 20) + labs(title = "SPACF"))
}
sim_acf(list(ar = c(0.8, -0.7)), title = "AR(2)") /
  sim_acf(list(ma = -0.8), title = "MA(1), theta = 0.8") /
  sim_acf(list(ar = 0.8, ma = 0.7), title = "ARMA(1,1), phi = 0.8, theta = -0.7")
```

![n = 200인 AR(2), MA(1), ARMA(1,1) 시뮬레이션의 SACF와 SPACF](./images/ts06-06.png)

ARMA(1,1)은 SACF와 SPACF 모두 절단되지 않고 줄어든다. 표본에서는 이론처럼 깔끔하게 절단되지 않는다. 점선($\pm 2/\sqrt n$)을 기준으로 "어디서 끊기는가", "서서히 줄어드는가"를 대략 읽는다.

## 6. AR, MA, ARMA 모형의 비교

| 구분 | AR($p$) | MA($q$) | ARMA($p$, $q$) |
|---|---|---|---|
| 현재 값을 설명하는 것 | 과거 관측값 | 과거 오차(충격) | 둘 다 |
| 정상성 조건 | $\phi(B) = 0$의 근이 단위원 밖 | 항상 정상 | AR 부분의 조건 |
| 가역성 조건 | 항상 가역 | $\theta(B) = 0$의 근이 단위원 밖 | MA 부분의 조건 |
| ACF | 지수적·사인 곡선형으로 감소 | 시차 $q$ 이후 0 (절단) | 절단 없이 감소, $k > q$에서 AR 차분방정식을 따름 |
| PACF | 시차 $p$ 이후 0 (절단) | 지수적·사인 곡선형으로 감소 | 절단 없이 감소 |
| 충격의 지속 | 무한히 (점점 약해짐) | $q$시점 뒤 사라짐 | 무한히 |
| 다른 표현 | MA($\infty$) | AR($\infty$) (가역일 때) | AR($\infty$), MA($\infty$) |
| 차수 식별 | PACF 절단점 | ACF 절단점 | 정보 기준 (EACF 등) |

AR과 MA는 ACF와 PACF의 역할이 서로 뒤바뀐 쌍대 관계다. 순수 AR이나 MA는 한쪽 함수의 절단점으로 차수를 정할 수 있지만, ARMA는 두 함수가 모두 감소하므로 절단점이 없다. 그래서 ARMA의 차수는 [8편](/posts/ts-08-model-fitting)의 정보 기준이나 과대적합 진단으로 정한다. 모수 절약 측면에서는, 높은 차수의 AR이나 MA로 근사해야 하는 구조를 낮은 차수의 ARMA로 표현할 수 있다는 것이 ARMA의 장점이다.

## 정리

- AR($p$): $\phi(B)(Z_t-\mu)=\epsilon_t$, 정상 조건은 근이 단위원 밖, AR(1)은 $\rho_k=\phi^k$이고 PACF는 시차 $p$ 이후 0이다.
- MA($q$): $Z_t-\mu=\theta(B)\epsilon_t$, 항상 정상이고 가역 조건이 필요하다. MA(1)은 $\rho_1=-\theta/(1+\theta^2)$이고 ACF는 시차 $q$ 이후 0이다.
- ARMA(1,1): $\rho_1=(\phi-\theta)(1-\phi\theta)/(1+\theta^2-2\phi\theta)$, $\rho_k=\phi\rho_{k-1}$ $(k\ge2)$. ACF와 PACF 모두 절단되지 않아 차수는 정보 기준으로 정한다.
- 혼동 주의: 교재의 $\theta$는 빼는 형태라 R에서 `ma = -theta`. $\theta$와 $1/\theta$는 같은 $\rho_1$을 주므로 $|\theta|<1$인 가역해를 고른다.

## 참고자료

- 조신섭·손영숙·성병찬, 『SAS/ETS를 이용한 시계열분석』, 6장.
- 이영미, 시계열분석 강의, 전북대학교.
