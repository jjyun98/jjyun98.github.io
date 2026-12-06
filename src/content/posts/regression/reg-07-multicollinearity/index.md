---
title: '회귀분석 - 다중공선성과 변수선택'
published: 2026-11-21
draft: false
description: '다중공선성의 정의와 증상, 분산팽창인자(VIF)의 유도, 상관행렬의 고유값으로 본 공선성(조건수, 조건지수, 분산분해비율), 주성분회귀를 포함한 대처 방법, 그리고 모든 가능한 회귀·단계적 선택과 수정결정계수·Mallows Cp·AIC·BIC·PRESS 기준을 정리한다.'
series: '회귀분석'
seriesOrder: 7
tags: ['통계학', '회귀분석', '수학', 'R']
---

김충락·강근석 『회귀분석』 2판과 KOCW 회귀분석(I) 15주 범위다. 설명변수들이 서로 거의 일차종속이면 최소제곱 추정량은 여전히 BLUE이지만 분산이 매우 커져 쓸모가 없어진다. 이 글은 그 정도를 재는 양(VIF, 조건수)을 유도하고 대처 방법을 정리한다. 대처 방법 중 하나가 변수를 줄이는 것이어서, 변수선택 기준도 함께 다룬다. 편향을 허용하는 능형회귀는 [11편](/posts/reg-11-ridge-lasso-stein)에서 다룬다. 예시는 공선성 연구의 고전인 R의 `longley` 자료(1947~1962년 미국 거시경제 변수 6개, 고용자 수 `Employed`, $n = 16$)다.

```r title="환경 설정"
options(digits = 4)
d <- longley; fit <- lm(Employed ~ ., data = d)
Xs <- as.matrix(d[, 1:6]); n <- nrow(d); k <- ncol(Xs)
round(cor(Xs), 3)
```

```text
             GNP.deflator   GNP Unemployed Armed.Forces Population  Year
GNP.deflator        1.000 0.992      0.621        0.465      0.979 0.991
GNP                 0.992 1.000      0.604        0.446      0.991 0.995
Unemployed          0.621 0.604      1.000       -0.177      0.687 0.668
Armed.Forces        0.465 0.446     -0.177        1.000      0.364 0.417
Population          0.979 0.991      0.687        0.364      1.000 0.994
Year                0.991 0.995      0.668        0.417      0.994 1.000
```

GNP, 인구, 연도, GNP 디플레이터가 서로 0.95 이상 상관되어 있다. 모두 시간과 함께 커지는 변수이기 때문이다.

## 1. 다중공선성이란

**완전 공선성**은 어떤 $\mathbf{c} \ne \mathbf{0}$에 대해 $\mathbf{Xc} = \mathbf{0}$인 경우다. $\mathbf{X}'\mathbf{X}$가 특이해 $\mathbf{b}$가 유일하지 않다. 가변수를 범주 수만큼 다 넣거나(절편과 일차종속), 단위만 다른 같은 변수를 두 번 넣으면 생긴다.

**근사 공선성**은 $\mathbf{Xc} \approx \mathbf{0}$, 곧 $\mathbf{X}'\mathbf{X}$가 특이행렬에 가까운 경우다. 다중공선성은 보통 이것을 말한다. 증상은 다음과 같다.

- 계수의 표준오차가 크다. 전체 F검정은 유의한데 개별 $t$검정은 유의하지 않다.
- 계수의 부호가 이론과 반대다.
- 자료를 조금 바꾸거나 변수 하나를 넣고 빼면 계수가 크게 바뀐다.

공선성은 **표본의 성질**이지 모형의 오류가 아니다. 적합값 $\hat{\mathbf y}$와 자료 범위 안의 예측은 공선성에 영향을 거의 받지 않는다. 사영 $\mathbf{H}$는 열공간에만 의존하기 때문이다. 문제가 되는 것은 개별 계수의 해석과, 공선성 구조가 다른 새 자료로의 예측이다.

```r title="전체 F는 매우 유의하지만 일부 계수는 유의하지 않다"
summary(fit)$coefficients
c(R2 = summary(fit)$r.squared, F = summary(fit)$fstatistic[[1]])
```

```text
               Estimate Std. Error t value  Pr(>|t|)
(Intercept)  -3.482e+03  8.904e+02 -3.9108 0.0035604
GNP.deflator  1.506e-02  8.491e-02  0.1774 0.8631408
GNP          -3.582e-02  3.349e-02 -1.0695 0.3126811
Unemployed   -2.020e-02  4.884e-03 -4.1364 0.0025351
Armed.Forces -1.033e-02  2.143e-03 -4.8220 0.0009444
Population   -5.110e-02  2.261e-01 -0.2261 0.8262118
Year          1.829e+00  4.555e-01  4.0159 0.0030368
      R2        F 
  0.9955 330.2853
```

## 2. 분산팽창인자

[4편](/posts/reg-04-multiple-regression) 3절의 FWL 정리에서

$$
\text{Var}(b_j) = \frac{\sigma^2}{S_{jj}(1 - R_j^2)} = \frac{\sigma^2}{S_{jj}}\cdot\text{VIF}_j, \qquad \text{VIF}_j = \frac{1}{1 - R_j^2}
$$

이다. $R_j^2$은 $x_j$를 나머지 설명변수에 회귀한 결정계수다. $\sigma^2/S_{jj}$는 $x_j$가 다른 변수와 직교할 때의 분산이므로, VIF는 **공선성 때문에 분산이 몇 배로 늘었는가**를 말한다. $\text{VIF}_j = 10$은 $R_j^2 = 0.9$, 표준오차 약 3.2배에 해당한다. 흔히 10을 넘으면 심각하다고 본다.

**상관행렬로 쓰면.** 설명변수를 표준화해 $\mathbf{X}^{*\prime}\mathbf{X}^* = \mathbf{R}_{xx}$(상관행렬)로 두면

$$
\text{VIF}_j = (\mathbf{R}_{xx}^{-1})_{jj}
$$

이다. 분할행렬의 역행렬 공식에서 $(\mathbf{R}^{-1})_{jj} = 1/(1 - \mathbf{r}_j'\mathbf{R}_{(j)}^{-1}\mathbf{r}_j)$이고, $\mathbf{r}_j'\mathbf{R}_{(j)}^{-1}\mathbf{r}_j$가 바로 $R_j^2$이기 때문이다.

```r title="VIF: 보조회귀와 상관행렬 역행렬"
vif_aux <- sapply(1:k, function(j) 1 / (1 - summary(lm(Xs[, j] ~ Xs[, -j]))$r.squared))
rbind(보조회귀 = vif_aux, 상관역행렬 = diag(solve(cor(Xs))))
```

```text
           GNP.deflator  GNP Unemployed Armed.Forces Population Year
보조회귀          135.5 1789      33.62        3.589      399.2  759
상관역행렬        135.5 1789      33.62        3.589      399.2  759
```

GNP의 VIF가 1789로, 다른 변수와 직교했을 때보다 표준오차가 $\sqrt{1789} \approx 42$배 크다. VIF가 10보다 작은 변수는 군인 수(3.6) 하나뿐이다. 연도는 VIF가 759인데도 유의한데, 계수 자체가 표준오차보다 훨씬 클 만큼 효과가 크기 때문이다. VIF는 분산이 늘었다는 뜻이지 반드시 유의하지 않다는 뜻은 아니다.

## 3. 고유값으로 본 공선성

### 3.1 조건수

상관행렬을 $\mathbf{R}_{xx} = \mathbf{V}\boldsymbol\Lambda\mathbf{V}'$로 고유분해한다($\lambda_1 \ge \cdots \ge \lambda_k > 0$). 작은 고유값 $\lambda_m \approx 0$은 $\lVert\mathbf{X}^*\mathbf{v}_m\rVert^2 = \lambda_m \approx 0$, 곧 고유벡터 $\mathbf{v}_m$ 방향의 일차결합이 거의 0이라는 뜻이다. 그 방향이 공선성의 정체다.

$$
\kappa = \sqrt{\lambda_1/\lambda_k} \quad (\text{조건수}), \qquad \eta_m = \sqrt{\lambda_1/\lambda_m} \quad (\text{조건지수})
$$

조건지수가 30을 넘으면 강한 공선성, 100을 넘으면 심각한 공선성으로 본다(벨슬리 기준; $\lambda_1/\lambda_k$ 자체를 조건수로 쓰는 교재도 있어 기준값이 다르다).

![왼쪽: 두 설명변수가 거의 한 직선 위에 있어 그 직선 방향 고유값은 크고 수직 방향 고유값은 0에 가깝다. 오른쪽: 계수의 신뢰타원이 b1 − b2 방향으로 길게 늘어나고 b1 + b2 방향으로는 좁다](./figures/fig-reg-collinear-ellipse.svg)

$\text{Cov}(\mathbf{b}) \propto (\mathbf{X}^{*\prime}\mathbf{X}^*)^{-1}$의 고유값은 $1/\lambda_m$이므로, $\lambda_m$이 작은 방향으로 신뢰타원이 길어진다. 두 변수가 양의 상관을 가지면 $b_1 + b_2$(두 변수가 함께 움직일 때의 효과)는 정확하게 추정되지만, $b_1 - b_2$(둘 중 누구의 효과인가)는 자료가 거의 알려 주지 않는다. 개별 계수가 유의하지 않아도 전체 F검정이 유의한 이유다.

### 3.2 분산분해

표준화 계수의 공분산은 $\sigma^2\mathbf{R}_{xx}^{-1} = \sigma^2\mathbf{V}\boldsymbol\Lambda^{-1}\mathbf{V}'$이므로

$$
\text{Var}(b_j^*) = \sigma^2\sum_{m=1}^k\frac{v_{jm}^2}{\lambda_m}, \qquad \text{VIF}_j = \sum_m\frac{v_{jm}^2}{\lambda_m}
$$

이다. 작은 고유값 $\lambda_m$은 그 방향에 하중 $v_{jm}$이 큰 계수들의 분산을 함께 부풀린다. **분산분해비율** $\pi_{mj} = (v_{jm}^2/\lambda_m)/\text{VIF}_j$를 표로 만들어, 조건지수가 큰 행에서 비율이 함께 큰(예: 0.5 이상) 변수 둘 이상이 서로 공선적인 묶음이다.

```r title="조건지수와 분산분해비율"
ev <- eigen(cor(Xs)); lam <- ev$values; V <- ev$vectors
phi <- sweep(V^2, 2, lam, "/")              # phi[j, m] = v_jm^2 / λ_m
prop <- t(phi / rowSums(phi))               # 행 = 고유값, 열 = 변수
colnames(prop) <- colnames(Xs)
round(cbind(고유값 = lam, 조건지수 = sqrt(lam[1] / lam), prop), 3)
```

```text
     고유값 조건지수 GNP.deflator   GNP Unemployed Armed.Forces Population Year
[1,]  4.603    1.000        0.000 0.000      0.001        0.002      0.000 0.00
[2,]  1.175    1.979        0.000 0.000      0.009        0.151      0.000 0.00
[3,]  0.203    4.757        0.001 0.000      0.078        0.432      0.000 0.00
[4,]  0.015   17.560        0.311 0.001      0.000        0.111      0.058 0.00
[5,]  0.003   42.471        0.330 0.005      0.001        0.064      0.295 0.29
[6,]  0.000  110.544        0.358 0.994      0.912        0.239      0.646 0.71
```

가장 작은 고유값(조건지수 110.5)의 행에서 GNP(0.99), 실업자 수(0.91), 연도(0.71), 인구(0.65)의 비율이 함께 크다. 이 변수들 사이에 거의 정확한 일차 관계가 하나 있다는 뜻이다. 두 번째로 작은 고유값(조건지수 42.5)에서는 GNP 디플레이터, 인구, 연도가 또 하나의 관계를 이룬다. 시간과 함께 커지는 변수들이 서로를 거의 설명하기 때문이다.

## 4. 대처

| 방법 | 내용 | 대가 |
|---|---|---|
| 변수 제거 | 공선적인 묶음에서 하나만 남긴다 | 뺀 변수의 효과가 남은 변수의 계수에 섞인다(누락변수 편향) |
| 변수 결합 | 비율(1인당 GNP), 합, 지수로 묶는다 | 해석이 바뀐다 |
| 자료 추가 | 공선성을 깨는 조합의 관측을 더한다 | 관측 연구에서는 어렵다 |
| 주성분회귀 | 작은 고유값의 주성분을 버리고 회귀 | 편향, 버린 성분이 $y$와 관련될 수 있음 |
| 능형회귀 | $\mathbf{X}'\mathbf{X} + k\mathbf{I}$로 안정화 | 편향 ([11편](/posts/reg-11-ridge-lasso-stein)) |
| 중심화 | 다항식·교호작용 항의 비본질적 공선성 제거 | 본질적 공선성에는 효과 없음 |

**주성분회귀.** 표준화 설명변수의 주성분 $\mathbf{Z} = \mathbf{X}^*\mathbf{V}$는 서로 직교하므로 $\mathbf{y}$를 $\mathbf{Z}$에 회귀하면 공선성이 없다. 고유값이 작은 성분 $\mathbf{z}_m$의 계수 분산은 $\sigma^2/\lambda_m$으로 크므로 이 성분들을 버리고 나머지로 회귀한 뒤 $\mathbf{b}^*_{\text{PC}} = \mathbf{V}_r\hat{\boldsymbol\gamma}_r$로 되돌린다. 분산을 줄이는 대신 버린 방향의 계수를 0으로 고정하는 편향이 생긴다. 고유값이 작다는 것은 $\mathbf{X}$에 대한 정보일 뿐이라서 버린 성분이 $y$를 잘 설명할 수도 있다는 점이 약점이다([PCR·PLS 글](/posts/dm-regularization)).

```r title="주성분회귀: 작은 고유값 성분 2개를 버린 경우"
Z <- scale(Xs) %*% V
yc <- d$Employed - mean(d$Employed)
g <- coef(lm(yc ~ 0 + Z))
b_ols <- V %*% g; b_pc <- V[, 1:4] %*% g[1:4]
sx <- apply(Xs, 2, sd)
round(cbind(OLS = drop(b_ols) / sx, PCR4 = drop(b_pc) / sx, row.names = NULL), 4)
```

```text
                 OLS    PCR4
GNP.deflator  0.0151  0.1210
GNP          -0.0358  0.0122
Unemployed   -0.0202 -0.0116
Armed.Forces -0.0103 -0.0064
Population   -0.0511  0.1236
Year          1.8292  0.1990
```

원래 척도로 되돌린 계수에서, 최소제곱은 GNP의 부호가 음(GNP가 늘면 고용이 준다)이지만 주성분회귀에서는 양으로 바뀌고 크기도 안정된다.

## 5. 변수선택

### 5.1 왜 줄이는가

참모형의 변수가 $\mathbf{X}_1$뿐인데 $\mathbf{X}_2$까지 넣으면(과대적합) 추정량은 불편이지만 분산이 커진다. 반대로 참모형이 $[\mathbf{X}_1\ \mathbf{X}_2]$인데 $\mathbf{X}_1$만 넣으면(과소적합)

$$
E(\mathbf{b}_1) = \boldsymbol\beta_1 + (\mathbf{X}_1'\mathbf{X}_1)^{-1}\mathbf{X}_1'\mathbf{X}_2\boldsymbol\beta_2
$$

로 편향되고(**누락변수 편향**), $s^2$도 과대추정된다. 대신 $\text{Cov}(\mathbf{b}_1)$은 작아진다. 변수선택은 이 편향-분산 균형을 고르는 일이다.

### 5.2 기준

$p$는 절편을 포함한 계수의 수, $\text{SSE}_p$는 그 모형의 잔차제곱합, $\hat\sigma^2$은 가장 큰 모형의 MSE다.

| 기준 | 식 | 고르는 법 |
|---|---|---|
| 수정결정계수 | $1 - (1 - R_p^2)(n - 1)/(n - p)$ | 최대 (= $s_p^2$ 최소) |
| Mallows $C_p$ | $\text{SSE}_p/\hat\sigma^2 - (n - 2p)$ | 작고 $p$에 가까운 것 |
| AIC | $n\log(\text{SSE}_p/n) + 2p$ | 최소 |
| BIC | $n\log(\text{SSE}_p/n) + p\log n$ | 최소 |
| PRESS | $\sum e_i^2/(1 - h_{ii})^2$ | 최소 |

**$C_p$의 근거.** 적합값의 총 평균제곱오차를 $\sigma^2$로 나눈 $\Gamma_p = \sum E(\hat y_i - \mu_i)^2/\sigma^2$을 추정한다. $\hat{\mathbf y} = \mathbf{H}_p\mathbf{y}$이면 분산 부분은 $\text{tr}(\mathbf{H}_p) = p$이고 편향 부분은 $\lVert(\mathbf{I} - \mathbf{H}_p)\boldsymbol\mu\rVert^2/\sigma^2$이다. 한편 $E(\text{SSE}_p) = (n - p)\sigma^2 + \lVert(\mathbf{I} - \mathbf{H}_p)\boldsymbol\mu\rVert^2$이므로

$$
\Gamma_p = p + \frac{E(\text{SSE}_p) - (n - p)\sigma^2}{\sigma^2} = \frac{E(\text{SSE}_p)}{\sigma^2} - (n - 2p)
$$

이고, 기댓값을 관측값으로, $\sigma^2$을 $\hat\sigma^2$으로 바꾼 것이 $C_p$다. 편향이 없는 모형은 $E(C_p) \approx p$이므로 "$C_p \approx p$"이면 편향이 작다는 뜻이다.

**AIC와 BIC.** 둘 다 "적합도 + 벌점"이다. AIC의 벌점 $2p$는 새 자료에서의 기대 로그가능도를 불편추정하는 데서 나오고, 정규 선형모형에서는 $C_p$와 대체로 같은 모형을 고른다. BIC의 벌점 $p\log n$은 $n \ge 8$이면 AIC보다 커서 더 작은 모형을 고른다. 참모형이 후보에 있으면 BIC는 $n \to \infty$에서 그것을 고르고(일치성), AIC는 예측오차 관점에서 효율적이다.

### 5.3 탐색 방법

- **모든 가능한 회귀:** $2^k$개 모형을 모두 적합해 기준을 비교한다. $k$가 크지 않으면 가장 확실하다.
- **전진선택:** 빈 모형에서 부분 F(또는 AIC)를 가장 많이 개선하는 변수를 하나씩 추가한다.
- **후진제거:** 전체 모형에서 가장 덜 중요한 변수를 하나씩 뺀다.
- **단계적 선택:** 전진선택을 하되 매 단계에서 이미 들어간 변수를 뺄지도 검토한다.

단계적 방법은 계산이 빠르지만 최적 모형을 보장하지 않고, 공선성이 있으면 진입 순서에 따라 결과가 달라진다. 무엇보다 **선택한 뒤의 $t$검정과 신뢰구간은 선택 과정을 무시한 것**이라 지나치게 낙관적이다. 같은 자료로 고르고 검정했기 때문이다.

```r title="모든 가능한 회귀 (63개 모형)"
s2_full <- summary(fit)$sigma^2
res <- do.call(rbind, lapply(1:k, function(m) {
  t(apply(combn(k, m), 2, function(idx) {
    f <- lm(d$Employed ~ Xs[, idx, drop = FALSE]); sse <- sum(resid(f)^2); p <- m + 1
    h <- hatvalues(f)
    c(p = p, R2a = summary(f)$adj.r.squared, Cp = sse / s2_full - (n - 2 * p),
      AIC = n * log(sse / n) + 2 * p, BIC = n * log(sse / n) + p * log(n),
      PRESS = sum((resid(f) / (1 - h))^2), id = sum(2^(idx - 1)))
  }))
}))
lab <- function(id) paste(colnames(Xs)[bitwAnd(id, 2^(0:(k - 1))) > 0], collapse = "+")
best <- sapply(c("R2a", "Cp", "AIC", "BIC", "PRESS"), function(cr) {
  i <- if (cr == "R2a") which.max(res[, cr]) else which.min(res[, cr]); lab(res[i, "id"]) })
best
```

```text
                               R2a                                 Cp 
"GNP+Unemployed+Armed.Forces+Year" "GNP+Unemployed+Armed.Forces+Year" 
                               AIC                                BIC 
"GNP+Unemployed+Armed.Forces+Year" "GNP+Unemployed+Armed.Forces+Year" 
                             PRESS 
"GNP+Unemployed+Armed.Forces+Year"
```

다섯 기준이 모두 같은 4변수 모형을 고른다. 그러나 이 모형에도 GNP와 연도가 함께 남아 있어 공선성이 해소되지 않았다. 변수선택은 예측력을 기준으로 고르므로 공선성 문제를 해결해 주지 않는다.

```r title="AIC 기준 단계적 선택 (step)"
st <- step(lm(Employed ~ 1, data = d), scope = formula(fit), direction = "both", trace = 0)
deparse(formula(st))
```

```text
[1] "Employed ~ GNP + Unemployed + Armed.Forces + Year"
```

## 비교

| | VIF | 조건지수 | 분산분해비율 |
|---|---|---|---|
| 단위 | 변수별 | 고유값(방향)별 | 고유값 × 변수 |
| 알려 주는 것 | 어느 계수가 불안정한가 | 공선 관계가 몇 개, 얼마나 강한가 | 어느 변수들이 함께 공선적인가 |
| 기준 | $> 10$ | $> 30$ | 큰 조건지수 행에서 $> 0.5$인 변수 둘 이상 |

| 기준 | 벌점 | 경향 | 근거 |
|---|---|---|---|
| $R_a^2$ | 약함 | 큰 모형 | $s^2$ 최소 |
| $C_p$, AIC | $2p$ | 예측 중심, 다소 큰 모형 | 기대 예측오차의 불편추정 |
| BIC | $p\log n$ | 작은 모형 | 사후확률, 일치성 |
| PRESS | 교차검증 | 예측 중심 | LOOCV |

## 정리

- 공선성은 $\mathbf{X}'\mathbf{X}$가 특이에 가까운 것이다. 적합값과 예측은 괜찮지만 개별 계수가 불안정하다.
- $\text{VIF}_j = 1/(1 - R_j^2) = (\mathbf{R}_{xx}^{-1})_{jj}$는 분산이 몇 배로 늘었는지를 말한다.
- 상관행렬의 작은 고유값이 공선성의 방향이고, 조건지수와 분산분해비율로 어떤 변수들이 얽혔는지 찾는다.
- 변수선택은 누락변수 편향과 분산의 균형이다. $C_p$·AIC는 예측, BIC는 간결성을 우선한다. 선택 후의 검정은 낙관적이다.

## 참고자료

- 김충락·강근석, 『회귀분석』 2판, 교우사.
- KOCW, 부산대학교 김충락, 회귀분석(I) 2021-1.
- Belsley, D. A., Kuh, E., Welsch, R. E. (1980). *Regression Diagnostics*. Wiley.
- Longley, J. W. (1967). An appraisal of least squares programs for the electronic computer from the point of view of the user. *JASA*, 62, 819–841.
- Mallows, C. L. (1973). Some comments on $C_p$. *Technometrics*, 15, 661–675.
