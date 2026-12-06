---
title: '수리통계학 - 비모수 통계와 로버스트 추정'
published: 2026-11-21
draft: false
description: '부호검정과 중앙값 추정, 윌콕슨 부호순위 검정과 호지스-레만 추정량, 맨-휘트니-윌콕슨 두 표본 검정, 점근상대효율(피트먼 효율)로 본 순위검정과 t검정의 비교, 크러스컬-월리스 검정, 영향함수와 붕괴점, 후버 M-추정량을 정리한다.'
series: '수리통계학'
seriesOrder: 13
tags: ['통계학', '수학', 'R']
---

Hogg·McKean·Craig 『Introduction to Mathematical Statistics』 10장을 정리했다. 지금까지의 추론은 대부분 정규분포를 가정했다. 이 장은 분포의 모양을 거의 가정하지 않는 방법(부호, 순위)과, 이상치가 섞여도 크게 흔들리지 않는 추정량을 다룬다. "정규성을 포기하면 얼마나 손해인가"를 점근상대효율로 재고, 의외로 손해가 작다는 것을 보인다. 회귀모형의 M추정과 붕괴점은 [회귀분석 10편](/posts/reg-10-robust)에서 이어진다.

```r title="환경 설정"
library(tidyverse)
library(MASS, exclude = "select")
theme_set(theme_minimal(base_size = 12))
```

## 1. 부호검정

$X_1, \dots, X_n$이 연속분포에서 나온 iid이고 중앙값이 $\theta$라 하자. $H_0: \theta = \theta_0$ 대 $H_1: \theta > \theta_0$를 검정한다. **부호통계량**

$$
S(\theta_0) = \#\{i : X_i > \theta_0\}
$$

은 $H_0$ 아래에서 각 관측값이 $\theta_0$보다 클 확률이 $1/2$이므로 $b(n, 1/2)$을 따른다. 분포 모양과 무관하게 정확한 분포를 안다. $S$가 크면 기각한다.

$S(\theta)$를 0으로 만드는(가장 균형 잡히게 하는) $\theta$가 표본 중앙값이고, 검정을 뒤집으면 [5편](/posts/ms-05-estimation-intervals)의 순서통계량 신뢰구간이 나온다. 추정, 검정, 구간이 모두 부호통계량 하나에서 나온다.

부호검정은 부호만 쓰고 크기를 버리므로 정보 손실이 크다. 정규분포에서 $t$검정에 대한 효율은 $2/\pi \approx 0.64$다(4절). 대신 꼬리가 두꺼운 분포에서는 $t$검정보다 낫다.

## 2. 윌콕슨 부호순위 검정

분포가 $\theta$에 대해 **대칭**이라고 가정하면 크기 정보도 쓸 수 있다. $|X_i - \theta_0|$의 순위를 $R_i$라 할 때

$$
T^+ = \sum_{i=1}^n R_i\,I(X_i > \theta_0)
$$

는 $\theta_0$보다 큰 관측값들의 순위 합이다. $H_0$ 아래에서 대칭성 때문에 각 순위 $1, \dots, n$이 독립적으로 확률 1/2씩 양의 부호를 받으므로

$$
E(T^+) = \frac{n(n + 1)}{4}, \qquad \text{Var}(T^+) = \frac{n(n + 1)(2n + 1)}{24}
$$

이고, 정확한 분포는 $2^n$가지 부호 배치를 세어 얻으며 $n$이 크면 정규근사한다.

유도: $\theta_0 = 0$으로 두면 대칭분포에서 $X_i$의 부호와 $|X_i|$는 독립이고($P(X > 0, |X| \le a) = P(0 < X \le a) = \frac12P(|X| \le a)$), 순위 $R_i$는 절댓값들만의 함수다. 따라서 순위 $j$를 가진 관측값이 양수인지를 나타내는 $I_j$들은 iid 베르누이(1/2)이고 $T^+ = \sum_{j=1}^n jI_j$이다.

$$
E(T^+) = \sum_{j=1}^n \frac j2 = \frac{n(n + 1)}{4}, \qquad \text{Var}(T^+) = \sum_{j=1}^n \frac{j^2}{4} = \frac{n(n + 1)(2n + 1)}{24}
$$

$T^+$는 **월시 평균** $(X_i + X_j)/2$ ($i \le j$) 중 $\theta_0$보다 큰 것의 개수와 같다. $\theta_0 = 0$이고 $|X_i| \le |X_j|$이면 $X_i + X_j$의 부호는 절댓값이 큰 $X_j$의 부호와 같다. 그러므로 양수인 $X_j$ 하나(절댓값 순위 $R_j$)마다, 절댓값이 그보다 작거나 같은 $X_i$ $R_j$개(자기 자신 포함)와 만든 월시 평균이 모두 양수이고, 음수인 $X_j$와는 양수인 평균이 생기지 않는다. 다 더하면 $\sum R_jI(X_j > 0) = T^+$이다. 그래서 $T^+$를 기댓값에 맞추는 추정량은 월시 평균의 중앙값이다. 이것을 **호지스-레만 추정량**이라 한다. 평균(모든 값을 동등하게)과 중앙값(가운데 값만)의 중간 성격이다.

`sleep` 자료는 같은 10명에게 두 수면제를 쓴 짝지은 자료다. 차이(약 2 − 약 1)에 세 검정을 적용한다.

```r
d <- with(sleep, extra[group == 2] - extra[group == 1])
d
c(sign_p = binom.test(sum(d > 0), sum(d != 0), alternative = "greater")$p.value,
  wilcoxon_p = suppressWarnings(wilcox.test(d, alternative = "greater")$p.value),
  t_p = t.test(d, alternative = "greater")$p.value)
walsh <- outer(d, d, "+") / 2
c(mean = mean(d), median = median(d), hodges_lehmann = median(walsh[upper.tri(walsh, diag = TRUE)]))
```

```text
 [1] 1.2 2.4 1.3 1.3 0.0 1.0 1.8 0.8 4.6 1.4
     sign_p  wilcoxon_p         t_p 
0.001953125 0.001953125 0.001416445 
          mean         median hodges_lehmann 
          1.58           1.30           1.30
```

차이 10개 중 0이 하나라 부호검정은 9개로 한다. 9개가 모두 양수라 부호검정 $p$값은 $(1/2)^9 = 0.0020$이고, 윌콕슨 검정도 모든 순위가 양의 부호를 받은 가장 극단적인 경우라 같은 값이 나왔다. 세 검정이 모두 유의하다. 호지스-레만 추정값은 이 표본에서 중앙값과 같은 1.30이고, 평균 1.58은 큰 값 4.6에 끌려 올라가 있다.

## 3. 맨-휘트니-윌콕슨 검정

독립인 두 표본 $X_1, \dots, X_{n_1}$과 $Y_1, \dots, Y_{n_2}$가 같은 모양의 분포에서 위치만 $\Delta$만큼 다르다고 하자($G(y) = F(y - \Delta)$). $H_0: \Delta = 0$을 검정한다.

두 표본을 합쳐 순위를 매기고 $Y$들의 순위 합 $W$를 구한다. $H_0$ 아래에서 합친 $n = n_1 + n_2$개의 순위 중 어느 $n_2$개가 $Y$의 것인지는 $\binom{n}{n_2}$가지가 모두 같은 확률이므로

$$
E(W) = \frac{n_2(n + 1)}{2}, \qquad \text{Var}(W) = \frac{n_1n_2(n + 1)}{12}
$$

이다. $W$는 $\{1, \dots, n\}$에서 비복원으로 뽑은 $n_2$개의 합이므로, 모집단 평균 $(n + 1)/2$, 모집단 분산 $(n^2 - 1)/12$와 유한모집단 보정 $(n - n_2)/(n - 1)$에서 $E(W) = n_2(n + 1)/2$, $\text{Var}(W) = n_2\cdot\frac{n^2 - 1}{12}\cdot\frac{n_1}{n - 1} = \frac{n_1n_2(n + 1)}{12}$이다.

동치인 통계량으로 $U = \#\{(i, j) : Y_j > X_i\} = W - n_2(n_2 + 1)/2$가 있다. $j$번째로 작은 $Y$의 합친 순위가 $R_{(j)}$이면 그 아래에 $Y$가 $j - 1$개, $X$가 $R_{(j)} - j$개 있으므로 $U = \sum_j(R_{(j)} - j) = W - n_2(n_2 + 1)/2$이다. 그리고 $U/(n_1n_2)$는 $P(Y > X)$의 불편추정량이다. 위치 차이 $\Delta$의 추정량은 모든 쌍의 차이 $Y_j - X_i$의 중앙값(두 표본 호지스-레만)이다.

```r
set.seed(17)
x <- rexp(12, rate = 1); y <- rexp(15, rate = 1) + 0.8          # 같은 모양, 위치만 0.8 이동
W <- sum(rank(c(x, y))[13:27]); n1 <- 12; n2 <- 15; n <- 27
z <- (W - n2 * (n + 1) / 2) / sqrt(n1 * n2 * (n + 1) / 12)
c(W = W, z = z, p_normal = 2 * pnorm(-abs(z)), p_wilcox = wilcox.test(y, x)$p.value, p_t = t.test(y, x)$p.value,
  shift_HL = median(outer(y, x, "-")))
```

```text
           W            z     p_normal     p_wilcox          p_t     shift_HL 
255.00000000   2.19577516   0.02810804   0.02814128   0.05360459   0.63659531
```

`wilcox.test`는 이 크기에서 정확한 분포를 쓰고, 직접 계산한 정규근사 $p$값(0.028)과 거의 같다. 치우친 지수분포라 $t$검정은 $p = 0.054$로 유의하지 않다. 위치 이동 추정값은 0.64로 참값 0.8보다 작지만 표본이 작아 오차 범위 안이다. 세 개 이상의 집단으로 늘린 것이 **크러스컬-월리스 검정**으로, 합친 순위로 일원분산분석의 $F$를 흉내 낸 통계량 $H = \frac{12}{n(n+1)}\sum n_j(\bar R_j - \frac{n+1}{2})^2$이 $H_0$ 아래에서 근사적으로 $\chi^2(b - 1)$이다.

## 4. 점근상대효율

두 검정을 비교할 때, 같은 대립가설에 대해 같은 검정력을 얻는 데 필요한 표본 크기의 비를 본다. 대립가설을 $\theta_0 + \delta/\sqrt n$처럼 귀무가설 쪽으로 다가가게 하면 이 비가 극한을 갖고, 이것을 **피트먼 점근상대효율**(ARE)이라 한다. $\text{ARE}(A, B) = 0.8$이면 검정 $A$는 검정 $B$보다 표본이 $1/0.8 = 1.25$배 필요하다.

위치모수 문제에서 $t$검정에 대한 ARE는 다음과 같다($f$는 오차의 pdf, $\sigma^2$은 분산).

$$
\text{ARE}(\text{부호}, t) = 4\sigma^2f(0)^2, \qquad \text{ARE}(\text{윌콕슨}, t) = 12\sigma^2\left[\int f^2(x)\,dx\right]^2
$$

유도의 틀은 이렇다. 검정통계량 $V_n$이 $\sqrt n[V_n - \mu(\theta)] \xrightarrow{D} N(0, \tau^2)$을 만족하고 $V_n$이 크면 기각한다고 하자. 대립가설 $\theta_n = \theta_0 + \delta/\sqrt n$에서 $\sqrt n[\mu(\theta_n) - \mu(\theta_0)] \to \delta\mu'(\theta_0)$이므로

$$
P_{\theta_n}\left(\frac{\sqrt n[V_n - \mu(\theta_0)]}{\tau} \ge z_\alpha\right) \to 1 - \Phi(z_\alpha - \delta c), \qquad c = \frac{\mu'(\theta_0)}{\tau}
$$

이다. $c$를 **효능**이라 한다. 같은 대립가설 $\theta_0 + \delta_A/\sqrt{n_A} = \theta_0 + \delta_B/\sqrt{n_B}$에서 같은 검정력을 얻으려면 $\delta_Ac_A = \delta_Bc_B$이어야 하므로 $n_B/n_A = (c_A/c_B)^2$, 즉 $\text{ARE}(A, B) = (c_A/c_B)^2$이다.

- $t$검정: $V_n = \bar X$, $\mu(\theta) = \theta$, $\tau = \sigma$이므로 $c_t = 1/\sigma$.
- 부호검정: $V_n = S/n$, $\mu(\theta) = P_\theta(X > 0) = 1 - F(-\theta)$이므로 $\mu'(0) = f(0)$, $\tau = 1/2$이고 $c_S = 2f(0)$.
- 따라서 $\text{ARE}(\text{부호}, t) = (2f(0)\sigma)^2 = 4\sigma^2f(0)^2$이다. 윌콕슨은 $T^+/\binom{n}{2}$가 $P(X_1 + X_2 > 0)$를 추정하고 그 도함수가 $2\int f^2$, $\tau = 1/\sqrt3$이라 $c_W = \sqrt{12}\int f^2$이다.

```r
are <- function(f, s2) c(sign = 4 * s2 * f(0)^2, wilcoxon = 12 * s2 * integrate(\(x) f(x)^2, -Inf, Inf)$value^2)
rbind(normal = are(dnorm, 1),
      logistic = are(dlogis, pi^2 / 3),
      laplace = are(\(x) 0.5 * exp(-abs(x)), 2),
      t3 = are(\(x) dt(x, 3), 3)) |> round(3)
```

```text
          sign wilcoxon
normal   0.637    0.955
logistic 0.822    1.097
laplace  2.000    1.500
t3       1.621    1.900
```

- 정규분포에서 윌콕슨은 $3/\pi = 0.955$로, 정규성을 가정하지 않아도 손해가 5% 미만이다.
- 꼬리가 두꺼운 분포(라플라스, $t_3$)에서는 순위검정이 $t$검정보다 효율이 높다.
- 윌콕슨의 $t$검정에 대한 ARE는 어떤 연속 대칭분포에서도 0.864 이상이다(호지스-레만). 반대로 $t$검정은 꼬리가 두꺼우면 효율이 0에 가까워질 수 있다.

같은 ARE가 대응하는 추정량(중앙값, 호지스-레만, 평균)의 점근분산 비에도 그대로 성립한다. [8편](/posts/ms-08-mle)에서 본 코시분포의 중앙값 대 MLE 비교가 같은 계산이다.

## 5. 로버스트 추정

표본평균은 관측값 하나만 극단적으로 바꿔도 얼마든지 움직인다. 이런 민감도를 재는 두 가지 척도가 있다.

**영향함수**는 분포 $F$에 점 $x$의 질량을 아주 조금($\epsilon$) 섞었을 때 추정량(함수형) $T$가 바뀌는 비율이다.

$$
IF(x; T, F) = \lim_{\epsilon \to 0}\frac{T[(1 - \epsilon)F + \epsilon\Delta_x] - T(F)}{\epsilon}
$$

평균은 $T(F_\epsilon) = (1 - \epsilon)\mu + \epsilon x$이므로 $IF(x) = x - \mu$로 $x$에 대해 유계가 아니다. 중앙값은 $F_\epsilon(\theta_\epsilon) = (1 - \epsilon)F(\theta_\epsilon) + \epsilon I(x \le \theta_\epsilon) = 1/2$를 $\epsilon$으로 미분해 $\epsilon = 0$을 넣으면 $f(\theta)\,IF - F(\theta) + I(x \le \theta) = 0$, 즉 $IF(x) = \text{sgn}(x - \theta)/[2f(\theta)]$로 유계다. 영향함수가 유계이면 이상치 하나의 영향이 제한된다. 영향함수의 분산 $E[IF(X)^2]$이 점근분산이 되므로 효율과도 연결된다.

**붕괴점**은 추정량을 무한대로 보내려면 표본의 몇 비율을 오염시켜야 하는가다. 평균은 $1/n \to 0$, 중앙값은 50%, 호지스-레만 추정량은 약 29%다.

**M-추정량.** MLE는 $\sum\psi(x_i - \theta) = 0$, $\psi = -f'/f$를 푸는 것이다. 정규분포면 $\psi(u) = u$(평균), 라플라스면 $\psi(u) = \text{sgn}(u)$(중앙값)이다. $\psi$를 직접 설계해 효율과 로버스트성을 조절한 것이 **M-추정량**이다. 대표적인 **후버** 추정량은

$$
\psi_k(u) = \begin{cases} u & |u| \le k \\ k\,\text{sgn}(u) & |u| > k \end{cases}
$$

로, 가운데에서는 평균처럼, 꼬리에서는 중앙값처럼 행동한다.

영향함수가 $\psi$에 비례하므로 유계다. 척도를 함께 추정하며 $k = 1.345\hat\sigma$를 쓰면 정규분포에서 효율이 95%다.

![세 가지 ψ 함수. 평균은 직선이라 끝없이 커지고, 중앙값은 부호만 보는 계단이며, 후버는 가운데에서 직선이다가 |u| > k에서 잘린다. 영향함수가 ψ에 비례하므로 잘린 ψ는 이상치의 영향을 제한한다](./figures/fig-ms-influence.svg)

```r
set.seed(18)
x <- c(rnorm(19, mean = 10, sd = 1), 60)                      # 이상치 하나
w <- outer(x, x, "+") / 2
c(mean = mean(x), median = median(x), hodges_lehmann = median(w[upper.tri(w, diag = TRUE)]),
  huber = huber(x, k = 1.345)$mu, trimmed_10 = mean(x, trim = 0.1))
```

```text
          mean         median hodges_lehmann          huber     trimmed_10 
      12.57459       10.05294       10.20397       10.18550       10.16091
```

이상치 60 하나로 평균은 12.57까지 끌려가지만, 나머지 추정량은 참값 10 근처에 머문다. 회귀에서는 `MASS::rlm`이 같은 원리의 로버스트 회귀를 한다.

## 6. 비교

| 검정 | 가정 | 쓰는 정보 | 정규에서 $t$ 대비 ARE | 대응 추정량 |
|---|---|---|---|---|
| $t$검정 | 정규 (또는 대표본) | 값 | 1 | 평균 |
| 부호검정 | 연속 | 부호 | 0.637 | 중앙값 |
| 윌콕슨 부호순위 | 연속, 대칭 | 부호와 순위 | 0.955 | 호지스-레만 |
| 맨-휘트니-윌콕슨 | 연속, 위치 이동 모형 | 합친 순위 | 0.955 | 쌍별 차이의 중앙값 |
| 크러스컬-월리스 | 연속, 위치 이동 | 합친 순위 | 0.955 ($F$ 대비) | |

| 추정량 | 영향함수 | 붕괴점 | 정규 효율 |
|---|---|---|---|
| 평균 | 비유계 | 0 | 1 |
| 중앙값 | 유계 | 50% | 0.637 |
| 호지스-레만 | 유계 | 29% | 0.955 |
| 후버 ($k = 1.345\sigma$) | 유계 | 50% (척도를 로버스트하게 추정할 때) | 0.95 |

## 정리

| 개념 | 핵심 |
|---|---|
| 부호검정 | $S \sim b(n, 1/2)$, 분포무관, 중앙값과 순서통계량 구간 |
| 윌콕슨 부호순위 | 대칭 가정, $E(T^+) = n(n+1)/4$, 호지스-레만 추정량 |
| 맨-휘트니-윌콕슨 | $E(W) = n_2(n+1)/2$, $U/(n_1n_2)$는 $P(Y > X)$ 추정 |
| 피트먼 ARE | 같은 검정력에 필요한 표본 크기의 역비 |
| 순위 대 $t$ | 정규에서 0.955, 어떤 대칭분포에서도 ≥ 0.864 |
| 영향함수·붕괴점 | 이상치 하나의 영향, 오염 허용 비율 |
| M-추정량 | $\sum\psi(x_i - \theta) = 0$, 후버는 꼬리를 잘라 유계 |

## 참고자료

- Hogg, R. V., McKean, J. W., & Craig, A. T. *Introduction to Mathematical Statistics* (8th ed.), Chapter 10.
