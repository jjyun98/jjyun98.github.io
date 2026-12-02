---
title: '회귀분석 - 잔차분석'
published: 2026-11-29
draft: false
description: '잔차의 평균·분산·상관 구조, 잔차 그림으로 선형성·등분산·독립·정규성을 진단하는 법, 반복 관측을 이용한 적합결여 검정, 브루시-페이건 검정과 더빈-왓슨 검정, 정규확률그림과 샤피로-윌크 검정, 위반 시 대처를 정리한다.'
series: '회귀분석'
seriesOrder: 3
tags: ['통계학', '회귀분석', 'R']
---

김충락·강근석 『회귀분석』 2판과 KOCW 회귀분석(I) 7주 범위다. [2편](/posts/reg-02-simple-regression)의 추론은 모두 1절의 네 가정 위에 서 있다. 가정은 오차 $\varepsilon_i$에 대한 것이지만 오차는 볼 수 없으므로, 그 추정값인 잔차 $e_i$로 확인한다. 이 글은 잔차의 성질과 가정별 진단 방법을 정리한다. 지렛값과 영향력은 [6편](/posts/reg-06-residuals-influence)에서 중회귀와 함께 다룬다.

```r title="환경 설정"
options(digits = 5)
fit <- lm(dist ~ speed, data = cars)
e <- resid(fit); yhat <- fitted(fit); x <- cars$speed; n <- nrow(cars)
```

## 1. 잔차의 성질

잔차 벡터는 $\mathbf{e} = (\mathbf{I} - \mathbf{H})\mathbf{y} = (\mathbf{I} - \mathbf{H})\boldsymbol\varepsilon$이다($(\mathbf{I} - \mathbf{H})\mathbf{X} = \mathbf{0}$). 따라서

$$
E(\mathbf{e}) = \mathbf{0}, \qquad \text{Cov}(\mathbf{e}) = \sigma^2(\mathbf{I} - \mathbf{H})
$$

이다. 단순회귀에서 모자행렬의 대각원소(지렛값)는

$$
h_{ii} = \frac1n + \frac{(x_i - \bar x)^2}{S_{xx}}
$$

이므로 $\text{Var}(e_i) = \sigma^2(1 - h_{ii})$다. 오차와 달리 잔차는

- **분산이 같지 않다.** $x_i$가 $\bar x$에서 먼 점의 잔차는 분산이 작다. 적합선이 그 점 쪽으로 끌려가기 때문이다.
- **상관되어 있다.** $\text{Cov}(e_i, e_j) = -\sigma^2h_{ij}$. 제약 $\sum e_i = 0$, $\sum x_ie_i = 0$ 때문에 $n - 2$개의 자유도만 있다.

$n$이 $p$보다 충분히 크면 $h_{ij}$가 작아 잔차가 오차를 잘 흉내 내지만, 표본이 작거나 지렛값이 큰 점이 있으면 차이가 커진다. 그래서 잔차를 비교할 때는 분산을 맞춘 **표준화 잔차**를 쓴다.

$$
r_i = \frac{e_i}{s\sqrt{1 - h_{ii}}}
$$

R의 `rstandard()`가 이것이다. 정규 오차이고 모형이 맞으면 $r_i$는 대략 표준정규를 따르므로 $|r_i| > 2$는 눈여겨볼 점, $|r_i| > 3$은 이상점 후보다.

## 2. 잔차 그림

가정마다 볼 그림이 다르다.

| 가정 | 그림 | 위반의 모양 |
|---|---|---|
| 선형성 | $e_i$ 대 $\hat y_i$ (또는 $x_i$) | 곡선 띠 (U자, 역U자) |
| 등분산 | $e_i$ 대 $\hat y_i$, $\sqrt{\lvert r_i\rvert}$ 대 $\hat y_i$ | 깔때기 모양 |
| 독립 | $e_i$ 대 시간·관측 순서, $e_i$ 대 $e_{i-1}$ | 같은 부호가 이어짐(양의 자기상관), 부호가 번갈아 바뀜(음) |
| 정규성 | 정규확률그림(Q-Q) | 꼬리가 직선에서 벗어남, S자 |
| 빠진 변수 | $e_i$ 대 모형에 없는 변수 | 추세 |

$e_i$를 $y_i$에 대해 그리면 안 된다. $\text{Cov}(\mathbf{e}, \mathbf{y}) = \sigma^2(\mathbf{I} - \mathbf{H})$이므로 모형이 맞아도 기울기 $1 - R^2$의 추세가 생긴다. 반면 $\text{Cov}(\mathbf{e}, \hat{\mathbf{y}}) = \sigma^2(\mathbf{I} - \mathbf{H})\mathbf{H} = \mathbf{0}$이므로 $\hat y$에 대한 그림은 모형이 맞으면 무늬가 없다.

```r base w=10 h=3.6 title="cars 자료의 잔차 그림"
r <- rstandard(fit)
par(mfrow = c(1, 3), mar = c(4.5, 4.5, 2.5, 1))
plot(yhat, e, pch = 16, col = "grey40", xlab = "적합값", ylab = "잔차", main = "잔차 대 적합값")
abline(h = 0, lty = 2); lines(lowess(yhat, e), col = "firebrick", lwd = 2)
plot(yhat, sqrt(abs(r)), pch = 16, col = "grey40", xlab = "적합값",
     ylab = expression(sqrt("|표준화 잔차|")), main = "척도-위치")
lines(lowess(yhat, sqrt(abs(r))), col = "firebrick", lwd = 2)
qqnorm(r, pch = 16, col = "grey40", main = "정규확률그림", xlab = "이론 분위수", ylab = "표준화 잔차")
qqline(r, lwd = 2)
```
![잔차 그림](./images/residual-plots.png)

세 그림에서 다음을 읽는다.

- 왼쪽: 평활선이 약하게 휘어 있다(작은 적합값과 큰 적합값에서 양, 중간에서 음). 제동거리가 속도의 제곱에 비례한다는 물리 법칙과 맞는다.
- 가운데: 적합값이 클수록 잔차의 크기가 커진다. 등분산 위반이다.
- 오른쪽: 오른쪽 꼬리가 직선 위로 올라간다. 큰 양의 잔차가 정규분포보다 많다(오른쪽 치우침).

세 문제는 함께 나타나는 경우가 많고, 반응변수 변환 하나로 함께 줄어들기도 한다(5절).

## 3. 적합결여 검정

같은 $x$에서 반응을 여러 번 관측했다면, 모형과 무관하게 순수한 오차분산을 추정할 수 있다. $x$의 서로 다른 값이 $c$개이고 $j$번째 값에서 $n_j$개를 관측했을 때 잔차제곱합을 둘로 나눈다.

$$
\underbrace{\sum_j\sum_k(y_{jk} - \hat y_j)^2}_{\text{SSE}} = \underbrace{\sum_j\sum_k(y_{jk} - \bar y_j)^2}_{\text{SSPE (순수오차)}} + \underbrace{\sum_j n_j(\bar y_j - \hat y_j)^2}_{\text{SSLF (적합결여)}}
$$

- SSPE는 각 $x$ 수준의 평균 $\bar y_j$를 기준으로 한 변동이다. 평균반응의 형태를 가정하지 않으므로 모형이 틀려도 $E(\text{SSPE}) = (n - c)\sigma^2$이다.
- SSLF는 수준별 평균이 직선에서 벗어난 정도다. 직선 모형이 맞으면 $E(\text{SSLF}) = (c - 2)\sigma^2$, 틀리면 더 크다.

$$
F = \frac{\text{SSLF}/(c - 2)}{\text{SSPE}/(n - c)} \sim F(c - 2, n - c) \quad (H_0: E(y \mid x) = \beta_0 + \beta_1x)
$$

계산은 직선 모형과 "$x$를 범주로 본 모형"(수준마다 평균이 자유로운 일원분산분석)의 부분 F검정과 같다.

```r title="cars의 적합결여 검정: 속도를 범주로 본 모형과 비교"
full <- lm(dist ~ factor(speed), data = cars)
c(수준수 = length(unique(x)), n = n)
anova(fit, full)
```

```text
수준수      n 
    19     50 
Analysis of Variance Table

Model 1: dist ~ speed
Model 2: dist ~ factor(speed)
  Res.Df   RSS Df Sum of Sq    F Pr(>F)
1     48 11354                         
2     31  6765 17      4589 1.24   0.29
```

$p$값이 커서 직선 모형의 적합결여 증거는 약하다. 잔차 그림의 약한 곡선이 이 정도 표본과 순수오차 크기에서는 검정으로 잡히지 않은 것이다. 적합결여 검정은 반복 관측이 있을 때만 가능하고, 검정력은 순수오차 자유도 $n - c$에 달려 있다.

## 4. 가정별 검정

그림이 주된 도구이고 검정은 보조다. 큰 표본에서는 사소한 위반도 유의하고, 작은 표본에서는 큰 위반도 놓친다.

### 4.1 등분산: 브루시-페이건 검정

오차분산이 설명변수의 함수 $\sigma_i^2 = h(\gamma_0 + \gamma_1x_i)$라고 두고 $H_0: \gamma_1 = 0$을 검정한다. 스코어 검정으로 유도하면 다음 절차가 된다.

1. $u_i = e_i^2/\hat\sigma^2_{\text{MLE}}$ ($\hat\sigma^2_{\text{MLE}} = \text{SSE}/n$)를 만든다.
2. $u_i$를 $x_i$에 회귀해 회귀제곱합 $\text{SSR}^*$을 구한다.
3. $\text{BP} = \text{SSR}^*/2 \;\dot\sim\; \chi^2(1)$.

이 통계량은 정규성에 민감해서, 쾨너(Koenker)의 수정판 $nR^{*2}$($R^{*2}$는 $e_i^2$를 $x_i$에 회귀한 결정계수)을 더 많이 쓴다. R `lmtest::bptest`의 기본값이 이것이다.

### 4.2 독립: 더빈-왓슨 검정

관측이 시간 순서일 때 오차가 $\varepsilon_t = \rho\varepsilon_{t-1} + u_t$(1차 자기회귀)를 따르는지 본다.

$$
d = \frac{\sum_{t=2}^n(e_t - e_{t-1})^2}{\sum_{t=1}^n e_t^2} \approx 2(1 - \hat\rho)
$$

$d \approx 2$이면 자기상관이 없고, 0에 가까우면 양의 자기상관, 4에 가까우면 음의 자기상관이다. $d$의 정확한 분포가 $\mathbf{X}$에 따라 달라서 표에는 하한 $d_L$과 상한 $d_U$가 있고, 그 사이는 판정 보류다. 시계열 회귀는 [시계열 시리즈](/posts/ts-05-stochastic-process)의 방법이 더 적합하다.

### 4.3 정규성: 샤피로-윌크 검정

정규확률그림의 직선성을 수치화한 검정이다. 통계량 $W$는 순서 잔차와 정규 순서통계량 기댓값의 상관 제곱에 가깝고, 1에 가까울수록 정규에 가깝다. 잔차는 서로 상관되어 있어 엄밀한 독립 표본이 아니지만 $n \gg p$이면 근사로 쓴다.

```r title="세 검정을 직접 계산"
# 브루시-페이건(쾨너 수정판): e^2를 x에 회귀한 nR^2
aux <- lm(e^2 ~ x); bp <- n * summary(aux)$r.squared
# 원래 BP: u = e^2 / (SSE/n)을 x에 회귀한 SSR / 2
u <- e^2 / (sum(e^2) / n); bp0 <- sum((fitted(lm(u ~ x)) - mean(u))^2) / 2
# 더빈-왓슨 (관측 순서 기준)
dw <- sum(diff(e)^2) / sum(e^2)
rbind(통계량 = c(BP_쾨너 = bp, BP_원래 = bp0, DW = dw),
      p값 = c(pchisq(bp, 1, lower.tail = FALSE), pchisq(bp0, 1, lower.tail = FALSE), NA))
shapiro.test(rstandard(fit))
```

```text
        BP_쾨너  BP_원래     DW
통계량 3.214880 4.650233 1.6762
p값    0.072972 0.031049     NA

	Shapiro-Wilk normality test

data:  rstandard(fit)
W = 0.945, p-value = 0.022
```

원래 BP는 5% 수준에서 등분산을 기각하고($p = 0.031$), 정규성에 강한 쾨너 판은 경계선이다($p = 0.073$). 오차가 정규가 아니면(아래 샤피로-윌크) 원래 BP는 이분산이 없어도 기각하기 쉬우므로, 두 값을 함께 보고 그림의 깔때기 모양과 맞춰 판단한다. `cars`는 속도 순으로 정렬되어 있어 더빈-왓슨 값은 시간 자기상관이 아니라 "속도 순서에서 잔차가 이어지는 정도"를 잰 것이다. 2에 가까워 선형성 위반이 심하지 않다는 3절의 결론과 맞는다. 정규성은 5% 수준에서 기각된다.

## 5. 위반에 대한 대처

| 위반 | 대처 | 다루는 글 |
|---|---|---|
| 비선형 | $x$ 변환($\log x$, $\sqrt x$), 다항식 항, 스플라인 | [8편](/posts/reg-08-dummy-polynomial), [14편](/posts/reg-14-nonlinear-nonparametric) |
| 이분산 | $y$의 분산안정 변환, 가중최소제곱, 이분산-일치 표준오차 | [9편](/posts/reg-09-boxcox-wls) |
| 비정규 | $y$ 변환(박스-칵스), 로버스트 회귀, GLM | [9편](/posts/reg-09-boxcox-wls), [10편](/posts/reg-10-robust), [12편](/posts/reg-12-glm-logistic) |
| 자기상관 | 일반화최소제곱, 오차의 ARMA 모형 | [9편](/posts/reg-09-boxcox-wls) |
| 이상점 | 자료 확인, 영향력 진단, 로버스트 회귀 | [6편](/posts/reg-06-residuals-influence), [10편](/posts/reg-10-robust) |

**분산안정 변환.** $\text{Var}(y) = g(\mu)$일 때 $T(y)$의 분산은 델타방법으로 $T'(\mu)^2g(\mu)$이다. 이를 상수로 만드는 $T$는 $T'(\mu) \propto g(\mu)^{-1/2}$에서 나온다.

| 분산 구조 | 변환 | 예 |
|---|---|---|
| $\sigma^2 \propto \mu$ | $\sqrt y$ | 포아송 계수 |
| $\sigma \propto \mu$ | $\log y$ | 양수이고 오른쪽으로 치우친 자료 |
| $\sigma \propto \mu^2$ | $1/y$ | |
| $\sigma^2 \propto \mu(1 - \mu)$ | $\arcsin\sqrt y$ | 비율 |

`cars`에서는 물리 법칙상 제동거리가 속도의 제곱에 비례하고 분산이 평균과 함께 커지므로 $\sqrt{\text{dist}}$를 쓰면 두 문제가 함께 줄어든다.

```r base w=10 h=3.6 title="√dist 모형의 잔차 그림"
fit2 <- lm(sqrt(dist) ~ speed, data = cars)
r2 <- rstandard(fit2)
par(mfrow = c(1, 3), mar = c(4.5, 4.5, 2.5, 1))
plot(fitted(fit2), resid(fit2), pch = 16, col = "grey40", xlab = "적합값", ylab = "잔차", main = "잔차 대 적합값")
abline(h = 0, lty = 2); lines(lowess(fitted(fit2), resid(fit2)), col = "firebrick", lwd = 2)
plot(fitted(fit2), sqrt(abs(r2)), pch = 16, col = "grey40", xlab = "적합값",
     ylab = expression(sqrt("|표준화 잔차|")), main = "척도-위치")
lines(lowess(fitted(fit2), sqrt(abs(r2))), col = "firebrick", lwd = 2)
qqnorm(r2, pch = 16, col = "grey40", main = "정규확률그림", xlab = "이론 분위수", ylab = "표준화 잔차")
qqline(r2, lwd = 2)
```
![변환 후 잔차 그림](./images/residual-plots-sqrt.png)

```r title="변환 전후 검정 비교"
e2 <- resid(fit2)
c(BP_쾨너_원래 = bp, BP_쾨너_변환 = n * summary(lm(e2^2 ~ x))$r.squared,
  SW_p_원래 = shapiro.test(rstandard(fit))$p.value, SW_p_변환 = shapiro.test(r2)$p.value)
```

```text
BP_쾨너_원래 BP_쾨너_변환    SW_p_원래    SW_p_변환 
    3.214880     0.011192     0.021695     0.329811
```

변환 후에는 척도-위치 그림의 추세가 거의 사라지고(쾨너 BP 3.21 → 0.011) 정규확률그림도 직선에 가까워진다(샤피로-윌크 $p$ 0.022 → 0.33). 변환한 모형의 계수는 $\sqrt{\text{dist}}$ 척도에서 해석해야 하고, 원래 척도의 예측은 $\hat y^2$이 평균이 아니라 대략 중앙값에 해당한다는 점에 주의한다.

## 비교

| | 오차 $\varepsilon_i$ | 잔차 $e_i$ | 표준화 잔차 $r_i$ |
|---|---|---|---|
| 관측 가능 | 아니오 | 예 | 예 |
| 평균 | 0 | 0 | 0 |
| 분산 | $\sigma^2$ | $\sigma^2(1 - h_{ii})$ | 약 1 |
| 상관 | 없음 | $-\sigma^2h_{ij}$ | 약간 있음 |
| 합 | 확률적 | 0 (절편 있을 때) | 0 아님 |

| 검정 | 대상 가정 | 귀무가설 | 필요 조건 |
|---|---|---|---|
| 적합결여 F | 선형성 | 평균반응이 직선 | 반복 관측 |
| 브루시-페이건 | 등분산 | 분산이 $x$와 무관 | |
| 더빈-왓슨 | 독립 | 1차 자기상관 0 | 의미 있는 관측 순서 |
| 샤피로-윌크 | 정규성 | 오차가 정규 | |

## 요약

- 잔차는 $\text{Cov}(\mathbf{e}) = \sigma^2(\mathbf{I} - \mathbf{H})$로 이분산이고 상관되어 있다. 비교할 때는 표준화 잔차를 쓴다.
- 잔차는 $\hat y$에 대해 그린다. $y$에 대해 그리면 모형이 맞아도 추세가 생긴다.
- 반복 관측이 있으면 SSE = SSPE + SSLF로 나눠 선형성을 검정할 수 있다.
- 검정은 그림의 보조다. 이분산과 비정규는 반응변수 변환으로 함께 줄어드는 경우가 많다.

## 참고자료

- 김충락·강근석, 『회귀분석』 2판, 교우사.
- KOCW, 부산대학교 김충락, 회귀분석(I) 2021-1.
- Kutner, M. H. 외, *Applied Linear Statistical Models*, 5th ed., 3장.
- Breusch, T. S., Pagan, A. R. (1979). A simple test for heteroscedasticity and random coefficient variation. *Econometrica*, 47, 1287–1294.
