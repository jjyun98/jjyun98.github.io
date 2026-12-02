---
title: '회귀분석 - 박스-칵스 변환과 가중최소제곱'
published: 2026-11-29
draft: false
description: '박스-칵스 변환족, 야코비안을 포함한 프로파일 가능도로 λ를 추정하는 법과 신뢰구간, 설명변수 변환(박스-티드웰), 일반화최소제곱(에이트킨 추정량)의 유도와 BLUE 성질, 가중최소제곱의 가중치 선택(알려진 가중치, 추정한 분산함수), 이분산-일치 표준오차를 정리한다.'
series: '회귀분석'
seriesOrder: 9
tags: ['통계학', '회귀분석', 'R']
---

김충락·강근석 『회귀분석』 2판과 KOCW 회귀분석(II) 3주(박스-칵스 변화모형)와 강의 개요의 가중최소제곱법 범위다. [3편](/posts/reg-03-residual-analysis)에서 이분산과 비정규성을 잔차로 찾았다. 이 글은 두 가지 처방을 정리한다. 하나는 반응변수를 변환해 가정이 맞게 만드는 것(박스-칵스), 다른 하나는 모형은 그대로 두고 분산 구조를 반영해 추정하는 것(가중·일반화 최소제곱)이다. 예시는 계속 `cars`와 `trees`(벚나무 31그루의 둘레 `Girth`, 키 `Height`, 부피 `Volume`)다.

```r title="환경 설정"
options(digits = 4)
library(MASS)
```

## 1. 박스-칵스 변환

### 1.1 변환족

양수 반응 $y$에 대해

$$
y^{(\lambda)} = \begin{cases}\dfrac{y^\lambda - 1}{\lambda}, & \lambda \ne 0\\[2mm] \log y, & \lambda = 0\end{cases}
$$

을 정의하고, 어떤 $\lambda$에서 $y^{(\lambda)} = \mathbf{x}'\boldsymbol\beta + \varepsilon$, $\varepsilon \sim N(0, \sigma^2)$가 성립한다고 가정한다. $(y^\lambda - 1)/\lambda$로 쓰는 이유는 $\lambda \to 0$에서 $\log y$로 연속적으로 이어지게 하기 위해서다(로피탈). $\lambda = 1$은 변환 없음(평행이동), $1/2$은 제곱근, $0$은 로그, $-1$은 역수다. [3편](/posts/reg-03-residual-analysis) 5절의 분산안정 변환이 모두 이 족에 들어 있다.

### 1.2 최대가능도 추정

변환된 $y^{(\lambda)}$가 정규라면, **원래 $y$**의 밀도는 야코비안 $\prod_i|dy_i^{(\lambda)}/dy_i| = \prod_iy_i^{\lambda - 1}$을 곱해야 한다. 그래서 로그가능도는

$$
\ell(\boldsymbol\beta, \sigma^2, \lambda) = -\frac n2\log(2\pi\sigma^2) - \frac{1}{2\sigma^2}\lVert\mathbf{y}^{(\lambda)} - \mathbf{X}\boldsymbol\beta\rVert^2 + (\lambda - 1)\sum_i\log y_i
$$

이다. 야코비안 항이 빠지면 $\lambda$가 작을수록 $y^{(\lambda)}$의 척도가 줄어 SSE가 작아지므로, SSE만 비교하는 것은 틀린 방법이다. $\lambda$를 고정하면 $\boldsymbol\beta$, $\sigma^2$의 MLE는 $y^{(\lambda)}$에 대한 보통의 최소제곱이므로, 대입한 **프로파일 로그가능도**는

$$
\ell_p(\lambda) = -\frac n2\log\frac{\text{SSE}(\lambda)}{n} + (\lambda - 1)\sum_i\log y_i + \text{상수}
$$

이다. 기하평균 $\dot y = (\prod y_i)^{1/n}$으로 정규화한 변환 $z^{(\lambda)} = y^{(\lambda)}/\dot y^{\lambda - 1}$을 쓰면 야코비안이 1이 되어 $\ell_p(\lambda) = -\frac n2\log\text{SSE}_z(\lambda)/n$가 된다. 이렇게 하면 $\lambda$가 달라도 SSE를 직접 비교할 수 있다.

$\hat\lambda$는 $\ell_p$를 격자에서 최대화해 구하고, 가능도비 검정을 뒤집어

$$
\{\lambda : 2[\ell_p(\hat\lambda) - \ell_p(\lambda)] \le \chi^2_{0.05}(1) = 3.84\}
$$

을 95% 신뢰구간으로 쓴다. 실제로는 구간 안에서 해석하기 쉬운 값(1, 1/2, 0, −1 등)을 고른다.

```r title="cars: 프로파일 가능도를 직접 계산하고 MASS::boxcox와 비교"
y <- cars$dist; x <- cars$speed; n <- length(y)
bc <- function(y, l) if (abs(l) < 1e-8) log(y) else (y^l - 1) / l
lp <- function(l) -n / 2 * log(sum(resid(lm(bc(y, l) ~ x))^2) / n) + (l - 1) * sum(log(y))
lams <- seq(-0.5, 1.5, by = 0.01); prof <- sapply(lams, lp)
lhat <- lams[which.max(prof)]
ci <- range(lams[2 * (max(prof) - prof) <= qchisq(0.95, 1)])
bx <- boxcox(dist ~ speed, data = cars, lambda = lams, plotit = FALSE)
c(lambda_hat = lhat, CI_lower = ci[1], CI_upper = ci[2], boxcox_hat = bx$x[which.max(bx$y)])
# 야코비안을 빼고 SSE만 보면 λ가 작을수록 좋아 보인다
c(SSE_0.5 = sum(resid(lm(bc(y, 0.5) ~ x))^2), SSE_0 = sum(resid(lm(log(y) ~ x))^2), SSE_1 = sum(resid(lm(y ~ x))^2))
```

```text
lambda_hat   CI_lower   CI_upper boxcox_hat 
      0.43       0.23       0.66       0.43 
  SSE_0.5     SSE_0     SSE_1 
  233.336     9.562 11353.521
```

$\hat\lambda \approx 0.43$이고 95% 구간에 $1/2$이 들어 있으며 1과 0은 들어 있지 않다. 제곱근 변환이 자료에 맞고, 물리 법칙(제동거리 $\propto$ 속도²)과도 맞는다.

```r base title="cars의 프로파일 로그가능도"
plot(lams, prof, type = "l", lwd = 2, xlab = expression(lambda), ylab = "프로파일 로그가능도")
abline(h = max(prof) - qchisq(0.95, 1) / 2, lty = 2)
abline(v = c(lhat, ci), lty = c(1, 3, 3), col = "firebrick")
```
![박스-칵스 프로파일 가능도](./images/boxcox-profile.png)

### 1.3 주의할 점

- 변환 후의 추론은 $\hat\lambda$를 고정된 값처럼 다룬다. $\lambda$의 추정 불확실성은 반영되지 않는다.
- 박스-칵스는 정규성, 등분산, 선형성을 **한 번에** 맞추려 한다. 세 목적이 서로 다른 $\lambda$를 원하면 절충이 된다.
- 원래 척도로의 역변환 $\hat y = (\lambda\hat\mu + 1)^{1/\lambda}$은 평균이 아니라 중앙값의 추정이다(옌센 부등식). 평균이 필요하면 보정이 필요하다.
- $y$에 0이나 음수가 있으면 이동 모수 $c$를 더한 $(y + c)^{(\lambda)}$를 쓴다.

### 1.4 설명변수의 변환

비선형성이 주로 설명변수 쪽 문제이면 $y$ 대신 $x$를 변환한다. **박스-티드웰** 방법은 $E(y) = \beta_0 + \beta_1x^\alpha$에서 $\alpha$를 추정한다. $x^\alpha$를 $\alpha = 1$ 근방에서 테일러 전개하면 $x^\alpha \approx x + (\alpha - 1)x\log x$이므로, $y$를 $x$와 $x\log x$에 회귀해 $x\log x$의 계수 $\hat\gamma$를 구하면 $\hat\alpha = 1 + \hat\gamma/\hat\beta_1$($\hat\beta_1$은 $x$만 넣은 모형의 기울기)이다. 필요하면 반복한다. $x\log x$ 항의 $t$검정이 "변환이 필요한가"의 검정이 된다.

**`trees` 예.** 나무 부피는 원기둥 부피 $\propto \text{둘레}^2 \times \text{키}$에 가까우므로, 로그를 취하면 $\log V = \beta_0 + \beta_1\log G + \beta_2\log H$로 선형이 되고 $\beta_1 \approx 2$, $\beta_2 \approx 1$이 기대된다. 박스-칵스로 이것을 확인할 수 있다.

```r title="trees: 박스-칵스와 로그-로그 모형"
bt <- boxcox(Volume ~ log(Girth) + log(Height), data = trees, lambda = seq(-1, 1, 0.01), plotit = FALSE)
c(lambda_hat = bt$x[which.max(bt$y)])
summary(lm(log(Volume) ~ log(Girth) + log(Height), data = trees))$coefficients
```

```text
lambda_hat 
     -0.07 
            Estimate Std. Error t value  Pr(>|t|)
(Intercept)   -6.632    0.79979  -8.292 5.057e-09
log(Girth)     1.983    0.07501  26.432 2.423e-21
log(Height)    1.117    0.20444   5.464 7.805e-06
```

$\hat\lambda = -0.07$로 0에 가깝고(로그 변환), 로그-로그 모형의 계수가 2와 1에 가깝다. 변환이 물리적 모형을 되찾아 준 예다.

## 2. 일반화최소제곱

### 2.1 에이트킨 추정량

오차의 공분산이 $\text{Cov}(\boldsymbol\varepsilon) = \sigma^2\mathbf{V}$($\mathbf{V}$는 알려진 양정치행렬)이면 보통 최소제곱(OLS)은 여전히 불편이지만($E\mathbf{b} = \boldsymbol\beta$) 더 이상 BLUE가 아니고, $\text{Cov}(\mathbf{b}) = \sigma^2(\mathbf{X}'\mathbf{X})^{-1}\mathbf{X}'\mathbf{VX}(\mathbf{X}'\mathbf{X})^{-1}$이라서 보통의 표준오차 공식도 틀린다.

$\mathbf{V} = \mathbf{KK}'$(예: 콜레스키)로 분해하고 양변에 $\mathbf{K}^{-1}$을 곱하면

$$
\mathbf{K}^{-1}\mathbf{y} = \mathbf{K}^{-1}\mathbf{X}\boldsymbol\beta + \mathbf{K}^{-1}\boldsymbol\varepsilon, \qquad \text{Cov}(\mathbf{K}^{-1}\boldsymbol\varepsilon) = \sigma^2\mathbf{K}^{-1}\mathbf{V}\mathbf{K}'^{-1} = \sigma^2\mathbf{I}
$$

로 가정을 만족하는 모형이 된다(**백색화**). 여기에 OLS를 적용하면

$$
\hat{\boldsymbol\beta}_{\text{GLS}} = (\mathbf{X}'\mathbf{V}^{-1}\mathbf{X})^{-1}\mathbf{X}'\mathbf{V}^{-1}\mathbf{y}, \qquad \text{Cov}(\hat{\boldsymbol\beta}_{\text{GLS}}) = \sigma^2(\mathbf{X}'\mathbf{V}^{-1}\mathbf{X})^{-1}
$$

이다. 이것을 **일반화최소제곱(GLS)** 또는 에이트킨 추정량이라 한다. 변환된 모형에 가우스-마르코프 정리([4편](/posts/reg-04-multiple-regression))를 적용하면 GLS가 BLUE다. $\mathbf{y}$의 선형 추정량은 $\mathbf{K}^{-1}\mathbf{y}$의 선형 추정량과 일대일 대응이기 때문이다. 정규 오차이면 GLS는 MLE이기도 하다. 오차분산은 $s^2 = (\mathbf{y} - \mathbf{X}\hat{\boldsymbol\beta})'\mathbf{V}^{-1}(\mathbf{y} - \mathbf{X}\hat{\boldsymbol\beta})/(n - p)$로 추정하고, 모든 검정은 변환된 모형에서 하면 된다.

### 2.2 가중최소제곱

$\mathbf{V}$가 대각행렬 $\text{diag}(1/w_1, \dots, 1/w_n)$, 곧 $\text{Var}(\varepsilon_i) = \sigma^2/w_i$이고 서로 무상관이면 GLS는

$$
\hat{\boldsymbol\beta}_{\text{WLS}} = \arg\min\sum_iw_i(y_i - \mathbf{x}_i'\boldsymbol\beta)^2 = (\mathbf{X}'\mathbf{WX})^{-1}\mathbf{X}'\mathbf{Wy}
$$

인 **가중최소제곱(WLS)**이 된다. 분산이 큰 관측값일수록 가중치를 작게 준다. 변환은 $\sqrt{w_i}y_i$를 $\sqrt{w_i}\mathbf{x}_i$에 회귀하는 것이다(절편 열도 $\sqrt{w_i}$가 된다).

가중치를 정하는 상황은 셋이다.

| 상황 | 분산 | 가중치 |
|---|---|---|
| $y_i$가 $n_i$개 관측의 평균 | $\sigma^2/n_i$ | $w_i = n_i$ |
| 분산이 설명변수에 비례 | $\sigma^2x_i$ | $w_i = 1/x_i$ |
| 표준편차가 평균에 비례 | $\sigma^2\mu_i^2$ | $w_i = 1/\hat\mu_i^2$ (반복 추정) |

분산 구조를 모르면 **추정한 가중치**를 쓴다. OLS 잔차의 절댓값 $|e_i|$(또는 $e_i^2$)를 $x$나 $\hat y$에 회귀해 표준편차 함수 $\hat\sigma_i$를 추정하고 $w_i = 1/\hat\sigma_i^2$로 WLS를 한다. 필요하면 WLS 잔차로 다시 추정한다(반복 재가중). 이렇게 얻은 추정량은 **실현 가능한 GLS**로, 대표본에서 GLS와 같은 효율을 가진다.

```r title="cars: 잔차 크기가 속도에 비례한다고 보고 WLS"
ols <- lm(dist ~ speed, data = cars)
sfun <- lm(abs(resid(ols)) ~ speed, data = cars)       # 표준편차 함수 추정
w <- 1 / fitted(sfun)^2
wls <- lm(dist ~ speed, data = cars, weights = w)
# 직접 계산: (X'WX)^{-1} X'Wy
X <- cbind(1, cars$speed); W <- diag(w)
cbind(OLS = coef(ols), WLS = coef(wls), 직접 = drop(solve(t(X) %*% W %*% X, t(X) %*% W %*% cars$dist)))
rbind(OLS_se = summary(ols)$coefficients[, 2], WLS_se = summary(wls)$coefficients[, 2])
```

```text
                OLS     WLS    직접
(Intercept) -17.579 -12.400 -12.400
speed         3.932   3.581   3.581
       (Intercept)  speed
OLS_se       6.758 0.4155
WLS_se       4.669 0.3440
```

WLS 잔차를 볼 때는 가중 잔차 $\sqrt{w_i}e_i$를 써야 한다. 보통 잔차는 설계상 이분산이 그대로 남아 있다.

## 3. 이분산-일치 표준오차

분산 구조를 모형화하지 않고 OLS를 그대로 쓰되, 표준오차만 바로잡는 방법도 있다. 2.1절의 공식에서 $\sigma^2\mathbf{V} = \text{diag}(\sigma_i^2)$를 $\text{diag}(e_i^2)$로 바꾸면

$$
\widehat{\text{Cov}}_{\text{HC0}}(\mathbf{b}) = (\mathbf{X}'\mathbf{X})^{-1}\left(\sum_ie_i^2\mathbf{x}_i\mathbf{x}_i'\right)(\mathbf{X}'\mathbf{X})^{-1}
$$

이다(화이트의 **샌드위치** 추정량). 개별 $e_i^2$는 $\sigma_i^2$의 좋은 추정이 아니지만, 가운데 행렬은 $n$개의 합이라 일치추정이 된다. 작은 표본에서는 $e_i^2$가 $\sigma_i^2(1 - h_{ii})$를 추정하므로 $e_i^2/(1 - h_{ii})$를 쓰는 HC2, $e_i^2/(1 - h_{ii})^2$를 쓰는 HC3가 더 낫다.

| 방법 | 추정량 | 표준오차 | 언제 |
|---|---|---|---|
| OLS + 보통 SE | OLS | 틀림 | 등분산일 때만 |
| OLS + 샌드위치 SE | OLS (비효율) | 대표본에서 맞음 | 분산 구조를 모를 때, 큰 표본 |
| WLS/GLS | 효율적 | 맞음 | 분산 구조를 알거나 잘 추정할 때 |

```r title="샌드위치 표준오차 (HC0, HC3)"
e <- resid(ols); h <- hatvalues(ols); XtXi <- solve(crossprod(X))
hc <- function(u) sqrt(diag(XtXi %*% t(X) %*% diag(u) %*% X %*% XtXi))
rbind(보통 = summary(ols)$coefficients[, 2], HC0 = hc(e^2), HC3 = hc(e^2 / (1 - h)^2))
```

```text
     (Intercept)  speed
보통       6.758 0.4155
HC0        5.542 0.3987
HC3        5.932 0.4275
```

이 자료에서 기울기의 표준오차는 세 방법이 0.40~0.43으로 크게 다르지 않다. HC0은 작은 표본에서 아래로 치우치는 경향이 있어 보통 SE보다 작게 나왔고, 지렛값을 보정한 HC3는 조금 크다. 절편의 표준오차는 샌드위치 쪽이 작다. 분산이 작은 저속 구간이 절편 추정을 주로 정하기 때문이다. 이분산이 이 정도로 완만하면 추론이 크게 바뀌지 않는다. 대신 분산 구조를 반영한 WLS는 두 계수의 표준오차를 모두 20~30% 줄였다. 효율을 얻는 것은 WLS이고, 샌드위치는 추론을 바로잡을 뿐이라는 차이가 여기서 드러난다.

## 비교

| | 박스-칵스 변환 | WLS/GLS | 샌드위치 SE |
|---|---|---|---|
| 바꾸는 것 | 반응의 척도 | 추정 방법 | 표준오차만 |
| 평균 모형 | 변환 척도에서 선형 | 원래 척도에서 선형 | 원래 척도에서 선형 |
| 해결하는 문제 | 이분산 + 비정규 + 비선형 | 이분산·상관 | 이분산 하의 추론 |
| 필요한 것 | 양수 $y$ | 분산 구조 | 큰 표본 |
| 계수 해석 | 변환 척도 | 그대로 | 그대로 |

## 요약

- 박스-칵스 $\lambda$는 야코비안을 포함한 프로파일 가능도로 추정한다. SSE만 비교하면 틀린다. 신뢰구간 안의 해석하기 쉬운 값을 고른다.
- $\text{Cov}(\boldsymbol\varepsilon) = \sigma^2\mathbf{V}$이면 백색화 후 OLS인 GLS $(\mathbf{X}'\mathbf{V}^{-1}\mathbf{X})^{-1}\mathbf{X}'\mathbf{V}^{-1}\mathbf{y}$가 BLUE다. 대각인 경우가 WLS다.
- 분산 구조를 모르면 잔차로 분산함수를 추정해 가중치를 만들거나, OLS에 샌드위치 표준오차를 쓴다.

## 참고자료

- 김충락·강근석, 『회귀분석』 2판, 교우사.
- KOCW, 부산대학교 김충락, 회귀분석(II) 2021-2.
- Box, G. E. P., Cox, D. R. (1964). An analysis of transformations. *JRSS B*, 26, 211–252.
- Box, G. E. P., Tidwell, P. W. (1962). Transformation of the independent variables. *Technometrics*, 4, 531–550.
- White, H. (1980). A heteroskedasticity-consistent covariance matrix estimator and a direct test for heteroskedasticity. *Econometrica*, 48, 817–838.
