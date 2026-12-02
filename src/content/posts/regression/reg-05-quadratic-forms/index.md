---
title: '회귀분석 - 이차형식과 제곱합'
published: 2026-11-29
draft: false
description: '회귀의 제곱합을 사영행렬의 이차형식으로 쓰고, 각 제곱합의 분포(비중심 카이제곱)와 독립성, 평균제곱의 기댓값을 유도한다. 제약 최소제곱으로 일반선형가설 Cβ=d의 F검정을 유도하고 가능도비 검정과 같음을 보인 뒤, 비중심 F분포로 검정력을 계산한다.'
series: '회귀분석'
seriesOrder: 5
tags: ['통계학', '회귀분석', '선형대수', 'R']
---

김충락·강근석 『회귀분석』 2판과 KOCW 회귀분석(I) 11주 범위다. [4편](/posts/reg-04-multiple-regression)에서 쓴 F검정들이 왜 F분포를 따르는지를 이 글에서 증명한다. 도구는 [1편](/posts/reg-01-matrix-distribution)의 두 정리(대칭 멱등이면 카이제곱, 곱이 0이면 독립)다. 모든 제곱합은 $\mathbf{y}'\mathbf{Py}$ 꼴이고 $\mathbf{P}$는 정사영행렬이다. 정규선형모형 일반의 증명은 [수리통계 정규선형모형](/posts/ms-12-normal-linear-models)에 있고, 여기서는 회귀의 언어로 정리한다.

```r title="환경 설정"
options(digits = 5)
d <- stackloss; fit <- lm(stack.loss ~ ., data = d)
X <- model.matrix(fit); y <- d$stack.loss; n <- nrow(X); p <- ncol(X)
```

## 1. 제곱합은 사영의 길이 제곱이다

세 사영행렬을 정의한다.

- $\mathbf{P}_0 = \mathbf{J}/n = \mathbf{1}(\mathbf{1}'\mathbf{1})^{-1}\mathbf{1}'$: 상수벡터 $\mathbf{1}$이 만드는 1차원 공간으로의 사영.
- $\mathbf{H} = \mathbf{X}(\mathbf{X}'\mathbf{X})^{-1}\mathbf{X}'$: $\mathbf{X}$의 열공간 $\mathcal{C}(\mathbf{X})$($p$차원)로의 사영.
- $\mathbf{I}$: 전체 공간 $\mathbb{R}^n$.

$\mathbf{1} \in \mathcal{C}(\mathbf{X})$(절편이 있음)이므로 $\mathbf{HP}_0 = \mathbf{P}_0\mathbf{H} = \mathbf{P}_0$이다. 그러면 $\mathbf{H} - \mathbf{P}_0$과 $\mathbf{I} - \mathbf{H}$도 대칭 멱등이고 서로 곱하면 0이다. 예를 들어 $(\mathbf{H} - \mathbf{P}_0)^2 = \mathbf{H} - 2\mathbf{P}_0 + \mathbf{P}_0 = \mathbf{H} - \mathbf{P}_0$이다. 따라서

$$
\mathbf{I} = \mathbf{P}_0 + (\mathbf{H} - \mathbf{P}_0) + (\mathbf{I} - \mathbf{H})
$$

는 $\mathbb{R}^n$을 서로 직교하는 세 부분공간(차원 $1$, $p - 1$, $n - p$)으로 나눈 것이고,

$$
\mathbf{y}'\mathbf{y} = \underbrace{n\bar y^2}_{\mathbf{y}'\mathbf{P}_0\mathbf{y}} + \underbrace{\text{SSR}}_{\mathbf{y}'(\mathbf{H} - \mathbf{P}_0)\mathbf{y}} + \underbrace{\text{SSE}}_{\mathbf{y}'(\mathbf{I} - \mathbf{H})\mathbf{y}}
$$

는 피타고라스 정리다. 자유도는 각 부분공간의 차원 = 사영행렬의 대각합이다.

```r title="사영행렬의 성질과 제곱합"
H <- X %*% solve(crossprod(X)) %*% t(X); P0 <- matrix(1 / n, n, n); I <- diag(n)
c(tr_P0 = sum(diag(P0)), tr_H_P0 = sum(diag(H - P0)), tr_I_H = sum(diag(I - H)),
  곱이0 = max(abs((H - P0) %*% (I - H))))
c(SSR = drop(t(y) %*% (H - P0) %*% y), SSE = drop(t(y) %*% (I - H) %*% y))
```

```text
    tr_P0   tr_H_P0    tr_I_H     곱이0 
1.000e+00 3.000e+00 1.700e+01 9.755e-15 
    SSR     SSE 
1890.41  178.83
```

## 2. 제곱합의 분포

$\mathbf{y} \sim N_n(\mathbf{X}\boldsymbol\beta, \sigma^2\mathbf{I})$이면 1편 3.2절에 의해

$$
\frac{\text{SSE}}{\sigma^2} \sim \chi^2(n - p), \qquad \frac{\text{SSR}}{\sigma^2} \sim \chi^2(p - 1, \lambda), \quad \lambda = \frac{\boldsymbol\beta'\mathbf{X}'(\mathbf{H} - \mathbf{P}_0)\mathbf{X}\boldsymbol\beta}{\sigma^2}
$$

이고, $(\mathbf{H} - \mathbf{P}_0)(\mathbf{I} - \mathbf{H}) = \mathbf{0}$이므로 둘은 독립이다. SSE의 비중심모수는 $(\mathbf{I} - \mathbf{H})\mathbf{X}\boldsymbol\beta = \mathbf{0}$이므로 0이다. 모형이 맞으면 잔차에는 평균 구조가 남지 않는다.

SSR의 비중심모수를 풀어 쓰면, $\mathbf{X} = [\mathbf{1}\ \mathbf{X}_1]$, $\boldsymbol\beta = (\beta_0, \boldsymbol\beta_1')'$에서 $(\mathbf{H} - \mathbf{P}_0)\mathbf{X}\boldsymbol\beta = (\mathbf{I} - \mathbf{P}_0)\mathbf{X}_1\boldsymbol\beta_1$이므로

$$
\lambda = \frac{\boldsymbol\beta_1'\mathbf{X}_c'\mathbf{X}_c\boldsymbol\beta_1}{\sigma^2}, \qquad \mathbf{X}_c = (\mathbf{I} - \mathbf{P}_0)\mathbf{X}_1 \text{ (중심화한 설명변수)}
$$

이다. $\lambda = 0 \iff \boldsymbol\beta_1 = \mathbf{0}$이다($\mathbf{X}_c$가 완전계수일 때). 그러므로 $H_0$ 아래에서

$$
F = \frac{\text{SSR}/(p - 1)}{\text{SSE}/(n - p)} \sim F(p - 1, n - p)
$$

이고, 대립가설 아래에서는 비중심 $F(p - 1, n - p, \lambda)$를 따른다.

**평균제곱의 기댓값.** 비중심 카이제곱 $\chi^2(r, \lambda)$의 평균은 $r + \lambda$이므로

$$
E(\text{MSE}) = \sigma^2, \qquad E(\text{MSR}) = \sigma^2 + \frac{\boldsymbol\beta_1'\mathbf{X}_c'\mathbf{X}_c\boldsymbol\beta_1}{p - 1}
$$

이다. 단순회귀에서는 $\sigma^2 + \beta_1^2S_{xx}$로 [2편](/posts/reg-02-simple-regression)의 결과와 같다. 기댓값 공식은 정규성이 필요 없다([1편](/posts/reg-01-matrix-distribution) 3.1절). F검정의 논리는 "$H_0$에서 분자와 분모의 기댓값이 같고, 대립가설에서는 분자만 커진다"이다.

## 3. 추가제곱합의 분포

$\mathbf{X} = [\mathbf{X}_1\ \mathbf{X}_2]$, $\mathbf{X}_2$가 $q$개 열, $\mathbf{H}_1$을 $\mathbf{X}_1$의 사영이라 하자. $\mathcal{C}(\mathbf{X}_1) \subset \mathcal{C}(\mathbf{X})$이므로 $\mathbf{HH}_1 = \mathbf{H}_1$이고, $\mathbf{H} - \mathbf{H}_1$은 계수 $q$의 대칭 멱등행렬이다.

$$
\text{SSR}(\mathbf{X}_2 \mid \mathbf{X}_1) = \text{SSE}_1 - \text{SSE} = \mathbf{y}'(\mathbf{I} - \mathbf{H}_1)\mathbf{y} - \mathbf{y}'(\mathbf{I} - \mathbf{H})\mathbf{y} = \mathbf{y}'(\mathbf{H} - \mathbf{H}_1)\mathbf{y}
$$

이고 $(\mathbf{H} - \mathbf{H}_1)(\mathbf{I} - \mathbf{H}) = \mathbf{0}$이므로 SSE와 독립이다. 비중심모수는 $\lambda = \lVert(\mathbf{H} - \mathbf{H}_1)\mathbf{X}_2\boldsymbol\beta_2\rVert^2/\sigma^2 = \boldsymbol\beta_2'\mathbf{X}_2'(\mathbf{I} - \mathbf{H}_1)\mathbf{X}_2\boldsymbol\beta_2/\sigma^2$로 $\boldsymbol\beta_2 = \mathbf{0}$일 때 0이다. [4편](/posts/reg-04-multiple-regression)의 부분 F검정이 이것이다.

**순차 제곱합.** 변수를 $\mathbf{X}_1 \subset [\mathbf{X}_1\ \mathbf{X}_2] \subset [\mathbf{X}_1\ \mathbf{X}_2\ \mathbf{X}_3]$처럼 늘려 가면 사영행렬이 $\mathbf{H}_1 \le \mathbf{H}_{12} \le \mathbf{H}$로 커지고, 그 차이들 $\mathbf{H}_1 - \mathbf{P}_0$, $\mathbf{H}_{12} - \mathbf{H}_1$, $\mathbf{H} - \mathbf{H}_{12}$가 서로 직교한다. 그래서 순차 제곱합은 합이 SSR이고 서로 독립이다. 반면 부분 제곱합 $\mathbf{H} - \mathbf{H}_{(-j)}$들은 서로 직교하지 않아 합이 SSR이 아니다.

## 4. 일반선형가설

### 4.1 제약 최소제곱

$H_0: \mathbf{C}\boldsymbol\beta = \mathbf{d}$($\mathbf{C}$는 $q \times p$, 계수 $q$) 아래에서 잔차제곱합을 최소화한다. 라그랑주 함수 $(\mathbf{y} - \mathbf{X}\boldsymbol\beta)'(\mathbf{y} - \mathbf{X}\boldsymbol\beta) + 2\boldsymbol\lambda'(\mathbf{C}\boldsymbol\beta - \mathbf{d})$를 $\boldsymbol\beta$로 미분하면 $\mathbf{X}'\mathbf{X}\boldsymbol\beta - \mathbf{X}'\mathbf{y} + \mathbf{C}'\boldsymbol\lambda = \mathbf{0}$, 곧 $\tilde{\boldsymbol\beta} = \mathbf{b} - (\mathbf{X}'\mathbf{X})^{-1}\mathbf{C}'\boldsymbol\lambda$이다. 제약 $\mathbf{C}\tilde{\boldsymbol\beta} = \mathbf{d}$에 넣어 $\boldsymbol\lambda$를 풀면

$$
\tilde{\boldsymbol\beta} = \mathbf{b} - (\mathbf{X}'\mathbf{X})^{-1}\mathbf{C}'[\mathbf{C}(\mathbf{X}'\mathbf{X})^{-1}\mathbf{C}']^{-1}(\mathbf{Cb} - \mathbf{d})
$$

이다. 제약 추정량은 제약을 위반한 정도 $\mathbf{Cb} - \mathbf{d}$만큼 비제약 추정량을 되돌린 것이다.

### 4.2 잔차제곱합의 증가량

$\mathbf{y} - \mathbf{X}\tilde{\boldsymbol\beta} = \mathbf{e} + \mathbf{X}(\mathbf{b} - \tilde{\boldsymbol\beta})$이고 $\mathbf{X}'\mathbf{e} = \mathbf{0}$이므로 교차항이 사라져

$$
\text{SSE}_R - \text{SSE}_F = (\mathbf{b} - \tilde{\boldsymbol\beta})'\mathbf{X}'\mathbf{X}(\mathbf{b} - \tilde{\boldsymbol\beta}) = (\mathbf{Cb} - \mathbf{d})'[\mathbf{C}(\mathbf{X}'\mathbf{X})^{-1}\mathbf{C}']^{-1}(\mathbf{Cb} - \mathbf{d})
$$

이다. 이 양을 $Q$라 하자.

### 4.3 $Q$의 분포

$\mathbf{Cb} - \mathbf{d} \sim N_q(\mathbf{C}\boldsymbol\beta - \mathbf{d}, \sigma^2\mathbf{V})$, $\mathbf{V} = \mathbf{C}(\mathbf{X}'\mathbf{X})^{-1}\mathbf{C}'$이다. 정규벡터 $\mathbf{z} \sim N_q(\boldsymbol\mu, \sigma^2\mathbf{V})$에 대해 $\mathbf{z}'\mathbf{V}^{-1}\mathbf{z}/\sigma^2 = \lVert\mathbf{V}^{-1/2}\mathbf{z}/\sigma\rVert^2$이고 $\mathbf{V}^{-1/2}\mathbf{z}/\sigma \sim N_q(\mathbf{V}^{-1/2}\boldsymbol\mu/\sigma, \mathbf{I})$이므로

$$
\frac{Q}{\sigma^2} \sim \chi^2\left(q,\ \frac{(\mathbf{C}\boldsymbol\beta - \mathbf{d})'\mathbf{V}^{-1}(\mathbf{C}\boldsymbol\beta - \mathbf{d})}{\sigma^2}\right)
$$

이다. $Q$는 $\mathbf{b}$의 함수이고 $\mathbf{b}$는 SSE와 독립이므로

$$
F = \frac{Q/q}{\text{SSE}/(n - p)} \sim F(q, n - p) \quad \text{under } H_0
$$

이다. 부분 F검정($\mathbf{C} = [\mathbf{0}\ \mathbf{I}_q]$, $\mathbf{d} = \mathbf{0}$), 전체 F검정, 개별 $t$검정($q = 1$일 때 $F = t^2$)이 모두 이것의 특수한 경우다.

### 4.4 가능도비 검정과 같다

정규 가능도를 $\sigma^2$에 대해 최대화하면 $\max\ell = -\frac n2\log(\text{SSE}/n) + \text{상수}$이므로, 가능도비는

$$
\Lambda = \left(\frac{\text{SSE}_F}{\text{SSE}_R}\right)^{n/2} = \left(1 + \frac{q}{n - p}F\right)^{-n/2}
$$

이다. $\Lambda$는 $F$의 감소함수이므로 "$\Lambda$가 작으면 기각"과 "$F$가 크면 기각"은 같은 검정이다. 대표본에서 $-2\log\Lambda \approx \chi^2(q)$이지만, 정규 선형모형에서는 정확한 F분포를 쓸 수 있다.

```r title="H0: β_Air = β_Water 와 H0: β_Acid = 0 을 동시에 검정 (q = 2)"
C <- rbind(c(0, 1, -1, 0), c(0, 0, 0, 1)); dvec <- c(0, 0)
b <- coef(fit); XtXi <- solve(crossprod(X)); s2 <- sum(resid(fit)^2) / (n - p)
Cb <- C %*% b - dvec
Q <- drop(t(Cb) %*% solve(C %*% XtXi %*% t(C)) %*% Cb)
F <- (Q / 2) / s2
# 제약 추정량으로 직접 적합한 축소모형: β_Air = β_Water이고 산 농도 없음
red <- lm(stack.loss ~ I(Air.Flow + Water.Temp), data = d)
c(Q = Q, SSE차이 = sum(resid(red)^2) - sum(resid(fit)^2), F = F, p값 = pf(F, 2, n - p, lower.tail = FALSE))
bt <- b - XtXi %*% t(C) %*% solve(C %*% XtXi %*% t(C)) %*% Cb
cbind(제약추정량 = drop(bt), 축소모형 = c(coef(red)[1], coef(red)[2], coef(red)[2], 0))
```

```text
       Q  SSE차이        F      p값 
28.21745 28.21745  1.34121  0.28784 
            제약추정량  축소모형
(Intercept)  -49.11228 -49.11228
Air.Flow       0.81738   0.81738
Water.Temp     0.81738   0.81738
Acid.Conc.     0.00000   0.00000
```

공식으로 구한 $Q$와 축소모형을 직접 적합한 SSE 차이가 28.217로 같고, 제약 추정량도 축소모형의 계수와 일치한다. $F(2, 17) = 1.34$, $p = 0.29$이므로 "공기 흐름과 냉각수 온도의 효과가 같고 산 농도는 필요 없다"는 가설을 기각하지 못한다.

## 5. 검정력

대립가설에서 F통계량은 비중심 $F(q, n - p, \lambda)$를 따르므로, 검정력은

$$
\pi(\lambda) = P\{F(q, n - p, \lambda) > F_\alpha(q, n - p)\}
$$

이다. $\lambda = (\mathbf{C}\boldsymbol\beta - \mathbf{d})'\mathbf{V}^{-1}(\mathbf{C}\boldsymbol\beta - \mathbf{d})/\sigma^2$는 "가설에서 벗어난 정도를 추정량의 표준오차 단위로 잰 것"이다. 검정력은 $\lambda$가 커질수록, $n - p$가 커질수록 커지고, 같은 $\lambda$에서는 $q$가 클수록 작아진다(검정할 방향이 많아 힘이 분산된다).

설계 단계에서는 $\lambda$에 $\mathbf{X}$가 들어가므로 $x$를 어떻게 배치하느냐가 검정력을 바꾼다. 단순회귀에서 $\lambda = \beta_1^2S_{xx}/\sigma^2$이므로 $x$를 넓게 퍼뜨릴수록 기울기 검정의 검정력이 크다.

```r base w=7 h=4.3 title="비중심 F분포와 검정력: q에 따른 차이"
lam <- seq(0, 25, by = 0.25); df2 <- 17
pw <- sapply(c(1, 2, 4), function(q) pf(qf(0.95, q, df2), q, df2, ncp = lam, lower.tail = FALSE))
matplot(lam, pw, type = "l", lty = 1, lwd = 2, col = c("black", "steelblue", "firebrick"),
        xlab = expression("비중심모수 " * lambda), ylab = "검정력 (α = 0.05)", ylim = c(0, 1))
legend("bottomright", paste0("q = ", c(1, 2, 4)), lwd = 2,
       col = c("black", "steelblue", "firebrick"), bty = "n", title = "분자 자유도 (n - p = 17)")
```
![검정력 곡선](./images/power.png)

```r title="같은 λ = 10에서 q에 따른 검정력"
sapply(c(q1 = 1, q2 = 2, q4 = 4), function(q) pf(qf(0.95, q, 17), q, 17, ncp = 10, lower.tail = FALSE))
```

```text
     q1      q2      q4 
0.84601 0.73695 0.58131
```

## 비교

| 제곱합 | 사영행렬 | 자유도 | 비중심모수 $\times\sigma^2$ | 0이 되는 조건 |
|---|---|---|---|---|
| SSE | $\mathbf{I} - \mathbf{H}$ | $n - p$ | 0 | 항상 (모형이 맞으면) |
| SSR | $\mathbf{H} - \mathbf{P}_0$ | $p - 1$ | $\boldsymbol\beta_1'\mathbf{X}_c'\mathbf{X}_c\boldsymbol\beta_1$ | $\boldsymbol\beta_1 = \mathbf{0}$ |
| $\text{SSR}(\mathbf{X}_2 \mid \mathbf{X}_1)$ | $\mathbf{H} - \mathbf{H}_1$ | $q$ | $\boldsymbol\beta_2'\mathbf{X}_2'(\mathbf{I} - \mathbf{H}_1)\mathbf{X}_2\boldsymbol\beta_2$ | $\boldsymbol\beta_2 = \mathbf{0}$ |
| $Q$ (일반선형가설) | | $q$ | $(\mathbf{C}\boldsymbol\beta - \mathbf{d})'\mathbf{V}^{-1}(\mathbf{C}\boldsymbol\beta - \mathbf{d})$ | $\mathbf{C}\boldsymbol\beta = \mathbf{d}$ |

## 요약

- 회귀의 제곱합은 직교하는 부분공간으로의 사영 길이 제곱이고, 자유도는 그 부분공간의 차원이다.
- 대칭 멱등 + 정규 → (비중심) 카이제곱, 사영행렬의 곱이 0 → 독립. 이 둘로 모든 F검정이 정당화된다.
- 일반선형가설 $\mathbf{C}\boldsymbol\beta = \mathbf{d}$의 F통계량은 제약 최소제곱에서 늘어난 SSE이고, 가능도비 검정과 같다.
- 대립가설에서는 비중심 F를 따르며, 검정력은 $\lambda$와 자유도로 정해진다.

## 참고자료

- 김충락·강근석, 『회귀분석』 2판, 교우사.
- KOCW, 부산대학교 김충락, 회귀분석(I) 2021-1.
- Seber, G. A. F., Lee, A. J., *Linear Regression Analysis*, 2nd ed., Wiley, 2~4장.
