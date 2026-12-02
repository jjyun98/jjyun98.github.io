---
title: '회귀분석 - 단순선형회귀모형'
published: 2026-11-29
draft: false
description: '단순선형회귀모형의 가정, 최소제곱 추정량의 유도와 성질(불편성, 분산, 가우스-마르코프), 오차분산 추정, 계수의 t검정과 신뢰구간, 평균반응의 신뢰구간과 예측구간, 분산분석표와 결정계수, 상관계수와의 관계, 원점을 지나는 회귀를 정리한다.'
series: '회귀분석'
seriesOrder: 2
tags: ['통계학', '회귀분석', 'R']
---

김충락·강근석 『회귀분석』 2판과 KOCW 회귀분석(I) 5~6주 범위다. 설명변수가 하나인 모형에서 최소제곱 추정량을 유도하고, 그 성질과 추론을 모두 손으로 계산할 수 있는 식으로 정리한다. 같은 결과를 [4편](/posts/reg-04-multiple-regression)에서 행렬로 다시 쓰면 중회귀가 된다. 예시는 R의 `cars` 자료(속도 `speed`, 제동거리 `dist`, $n = 50$)다.

```r title="환경 설정"
options(digits = 5)
x <- cars$speed; y <- cars$dist; n <- length(y)
```

## 1. 모형과 가정

$$
y_i = \beta_0 + \beta_1x_i + \varepsilon_i, \qquad i = 1, \dots, n
$$

- $x_i$는 고정된 값(확률변수라면 $x$가 주어졌을 때의 조건부 분석으로 본다).
- $E(\varepsilon_i) = 0$: 평균반응이 $E(y \mid x) = \beta_0 + \beta_1x$로 **직선**이다.
- $\text{Var}(\varepsilon_i) = \sigma^2$: **등분산**.
- $\text{Cov}(\varepsilon_i, \varepsilon_j) = 0$ ($i \ne j$): **무상관**.
- 추론에는 여기에 $\varepsilon_i \sim N(0, \sigma^2)$ **정규성**을 더한다. 그러면 무상관은 독립이 된다.

$\beta_1$은 $x$가 한 단위 커질 때 평균반응의 변화량이고, $\beta_0$은 $x = 0$에서의 평균반응이다. $x = 0$이 자료 범위 밖이면 $\beta_0$은 해석하지 않는다. `cars`에서 속도 0인 차의 제동거리는 의미가 없다.

## 2. 최소제곱 추정

### 2.1 유도

잔차제곱합 $S(\beta_0, \beta_1) = \sum(y_i - \beta_0 - \beta_1x_i)^2$를 최소화한다. 편미분을 0으로 두면 **정규방정식**

$$
\sum(y_i - b_0 - b_1x_i) = 0, \qquad \sum x_i(y_i - b_0 - b_1x_i) = 0
$$

을 얻는다. 첫 식에서 $b_0 = \bar y - b_1\bar x$이고, 이것을 둘째 식에 넣으면

$$
b_1 = \frac{S_{xy}}{S_{xx}}, \qquad S_{xx} = \sum(x_i - \bar x)^2,\ \ S_{xy} = \sum(x_i - \bar x)(y_i - \bar y) = \sum(x_i - \bar x)y_i
$$

이다. $S$의 헤시안은 $2\begin{pmatrix}n & \sum x_i\\ \sum x_i & \sum x_i^2\end{pmatrix}$이고 행렬식이 $4nS_{xx} > 0$이므로($x$가 모두 같지 않으면) 최솟값이다.

정규방정식은 잔차 $e_i = y_i - \hat y_i$에 대해 다음을 말한다.

1. $\sum e_i = 0$ (절편이 있으면 잔차의 합은 0).
2. $\sum x_ie_i = 0$ (잔차와 설명변수는 직교).
3. 따라서 $\sum\hat y_ie_i = 0$ (잔차와 적합값도 직교).
4. 적합된 직선은 $(\bar x, \bar y)$를 지난다.

```r title="정규방정식의 해와 lm 비교"
Sxx <- sum((x - mean(x))^2); Sxy <- sum((x - mean(x)) * (y - mean(y)))
b1 <- Sxy / Sxx; b0 <- mean(y) - b1 * mean(x)
fit <- lm(dist ~ speed, data = cars)
rbind(직접 = c(b0, b1), lm = coef(fit))
e <- resid(fit)
c(잔차합 = sum(e), x와곱 = sum(x * e), 적합값과곱 = sum(fitted(fit) * e))
```

```text
     (Intercept)  speed
직접     -17.579 3.9324
lm       -17.579 3.9324
    잔차합      x와곱 적합값과곱 
3.2863e-14 1.0232e-12 3.4106e-12
```

속도가 1 mph 빨라지면 평균 제동거리가 약 3.93 ft 늘어난다.

### 2.2 추정량의 성질

$b_1 = \sum k_iy_i$, $k_i = (x_i - \bar x)/S_{xx}$로 $y$의 **일차결합**이다. $\sum k_i = 0$, $\sum k_ix_i = 1$, $\sum k_i^2 = 1/S_{xx}$를 쓰면

$$
E(b_1) = \sum k_i(\beta_0 + \beta_1x_i) = \beta_1, \qquad \text{Var}(b_1) = \sigma^2\sum k_i^2 = \frac{\sigma^2}{S_{xx}}
$$

이다. 같은 방법으로

$$
E(b_0) = \beta_0, \quad \text{Var}(b_0) = \sigma^2\left(\frac1n + \frac{\bar x^2}{S_{xx}}\right), \quad \text{Cov}(b_0, b_1) = -\frac{\bar x\sigma^2}{S_{xx}}
$$

이다($\text{Cov}(\bar y, b_1) = \sigma^2\sum k_i/n = 0$을 쓴다). $\bar x > 0$이면 두 추정량은 음의 상관을 가진다. 기울기를 크게 잡으면 직선이 $(\bar x, \bar y)$를 지나야 하므로 절편이 작아지기 때문이다.

$\text{Var}(b_1) = \sigma^2/S_{xx}$는 실험 설계에 대한 답도 준다. $x$를 넓게 퍼뜨릴수록 기울기가 정확해진다. 다만 양 끝에만 두면 직선성을 확인할 수 없다.

### 2.3 가우스-마르코프 정리

**정리.** 1절의 가정(정규성 불필요) 아래에서 $b_1$은 $\beta_1$의 모든 **선형 불편 추정량** 가운데 분산이 가장 작다(BLUE).

*증명.* 다른 선형 불편 추정량을 $\tilde\beta_1 = \sum c_iy_i$라 하자. 모든 $\beta_0, \beta_1$에서 $E(\tilde\beta_1) = \beta_0\sum c_i + \beta_1\sum c_ix_i = \beta_1$이려면 $\sum c_i = 0$, $\sum c_ix_i = 1$이어야 한다. $d_i = c_i - k_i$로 두면

$$
\sum k_id_i = \frac{\sum(x_i - \bar x)c_i}{S_{xx}} - \sum k_i^2 = \frac{1}{S_{xx}} - \frac{1}{S_{xx}} = 0
$$

이므로 $\text{Var}(\tilde\beta_1) = \sigma^2\sum(k_i + d_i)^2 = \sigma^2\sum k_i^2 + \sigma^2\sum d_i^2 \ge \text{Var}(b_1)$이고, 등호는 모든 $d_i = 0$일 때만 성립한다. $\square$

"선형"과 "불편" 두 제한이 중요하다. 비선형 추정량(로버스트 추정, [10편](/posts/reg-10-robust))이나 편향 추정량(능형, [11편](/posts/reg-11-ridge-lasso-stein))은 이 비교에 들어가지 않으며, 오차가 정규가 아니거나 공선성이 있으면 실제로 더 나을 수 있다. 정규 오차에서는 $b_1$이 모든 불편 추정량 중 최소분산이다(크라메르-라오 하한 도달, [수리통계 MLE](/posts/ms-08-mle)).

### 2.4 오차분산의 추정

잔차제곱합 $\text{SSE} = \sum e_i^2$에 대해 $E(\text{SSE}) = (n - 2)\sigma^2$이다([1편](/posts/reg-01-matrix-distribution) 3.1절에서 $p = 2$). 따라서

$$
s^2 = \text{MSE} = \frac{\text{SSE}}{n - 2}
$$

가 불편추정량이다. 자유도가 $n - 2$인 것은 잔차가 정규방정식 두 개의 제약($\sum e_i = 0$, $\sum x_ie_i = 0$)을 받기 때문이다. 정규 오차에서는 $\text{SSE}/\sigma^2 \sim \chi^2(n - 2)$이고 $(b_0, b_1)$과 독립이다.

## 3. 회귀계수의 추론

정규성 아래에서 $b_1 \sim N(\beta_1, \sigma^2/S_{xx})$이고 $s^2$과 독립이므로

$$
t = \frac{b_1 - \beta_1}{s/\sqrt{S_{xx}}} \sim t(n - 2)
$$

이다. 이로부터

- $100(1 - \alpha)\%$ 신뢰구간: $b_1 \pm t_{\alpha/2}(n - 2)\,s/\sqrt{S_{xx}}$
- $H_0: \beta_1 = 0$의 검정: $|t| > t_{\alpha/2}(n - 2)$이면 기각

을 얻는다. $\beta_1 = 0$을 기각하지 못한다는 것은 "$x$와 $y$가 무관하다"가 아니라 "**직선 관계**의 증거가 없다"는 뜻이다. 곡선 관계는 직선 기울기가 0에 가까울 수 있다.

$\beta_0$도 같은 방식으로 $t = (b_0 - \beta_0)/\text{se}(b_0)$, $\text{se}(b_0) = s\sqrt{1/n + \bar x^2/S_{xx}}$를 쓴다.

```r title="표준오차, t값, 신뢰구간"
s <- sqrt(sum(e^2) / (n - 2))
se_b1 <- s / sqrt(Sxx); se_b0 <- s * sqrt(1/n + mean(x)^2 / Sxx)
cbind(추정값 = c(b0, b1), 표준오차 = c(se_b0, se_b1), t값 = c(b0, b1) / c(se_b0, se_b1))
summary(fit)$coefficients
confint(fit)
```

```text
       추정값 표준오차     t값
[1,] -17.5791  6.75844 -2.6011
[2,]   3.9324  0.41551  9.4640
            Estimate Std. Error t value   Pr(>|t|)
(Intercept) -17.5791    6.75844 -2.6011 1.2319e-02
speed         3.9324    0.41551  9.4640 1.4898e-12
              2.5 %  97.5 %
(Intercept) -31.168 -3.9903
speed         3.097  4.7679
```

## 4. 평균반응과 새 관측값

### 4.1 평균반응의 신뢰구간

$x_0$에서의 평균반응 $\mu_0 = \beta_0 + \beta_1x_0$의 추정량 $\hat\mu_0 = b_0 + b_1x_0 = \bar y + b_1(x_0 - \bar x)$의 분산은 ($\bar y$와 $b_1$이 무상관)

$$
\text{Var}(\hat\mu_0) = \sigma^2\left[\frac1n + \frac{(x_0 - \bar x)^2}{S_{xx}}\right]
$$

이다. 구간은 $\hat\mu_0 \pm t_{\alpha/2}(n - 2)\,s\sqrt{1/n + (x_0 - \bar x)^2/S_{xx}}$이고, $x_0$이 $\bar x$에서 멀수록 넓어진다. 직선이 $(\bar x, \bar y)$를 축으로 흔들리기 때문이다.

### 4.2 예측구간

새 관측값 $y_0 = \mu_0 + \varepsilon_0$을 예측할 때는 $\varepsilon_0$의 변동이 더해진다. $y_0 - \hat\mu_0$의 분산은 ($\varepsilon_0$이 기존 자료와 독립)

$$
\text{Var}(y_0 - \hat\mu_0) = \sigma^2\left[1 + \frac1n + \frac{(x_0 - \bar x)^2}{S_{xx}}\right]
$$

이다. 신뢰구간과 달리 $n \to \infty$에서도 폭이 $2z_{\alpha/2}\sigma$보다 좁아지지 않는다. 예측구간은 정규성에 민감하다. 평균반응의 구간은 중심극한정리로 정규성 위반에 강하지만, 예측구간의 "1" 부분은 $\varepsilon_0$ 하나의 분포라서 어떤 근사도 돕지 않는다.

**동시 구간.** 모든 $x_0$에 대해 동시에 $1 - \alpha$로 덮는 띠는 워킹-호텔링 띠 $\hat\mu_0 \pm \sqrt{2F_\alpha(2, n - 2)}\,\text{se}(\hat\mu_0)$이다. 몇 개의 $x_0$에서만 필요하면 본페로니($t_{\alpha/(2g)}$)가 더 좁을 수 있다.

```r title="속도 15, 25에서 평균반응 신뢰구간과 예측구간"
new <- data.frame(speed = c(15, 25))
predict(fit, new, interval = "confidence")
predict(fit, new, interval = "prediction")
```

```text
     fit    lwr    upr
1 41.407 37.021 45.793
2 80.731 71.596 89.866
     fit    lwr     upr
1 41.407 10.175  72.639
2 80.731 48.487 112.975
```

```r base title="신뢰띠와 예측띠"
g <- data.frame(speed = seq(4, 25, length.out = 100))
ci <- predict(fit, g, interval = "confidence"); pi <- predict(fit, g, interval = "prediction")
plot(x, y, pch = 16, col = "grey40", xlab = "속도 (mph)", ylab = "제동거리 (ft)")
abline(fit, lwd = 2)
matlines(g$speed, ci[, 2:3], lty = 2, col = "steelblue", lwd = 2)
matlines(g$speed, pi[, 2:3], lty = 3, col = "firebrick", lwd = 2)
legend("topleft", c("적합선", "평균반응 95% 신뢰띠", "95% 예측띠"),
       lty = c(1, 2, 3), col = c("black", "steelblue", "firebrick"), lwd = 2, bty = "n")
```
![신뢰띠와 예측띠](./images/bands.png)

## 5. 분산분석과 결정계수

### 5.1 제곱합의 분해

$y_i - \bar y = (\hat y_i - \bar y) + (y_i - \hat y_i)$를 제곱해 더하면 교차항 $\sum(\hat y_i - \bar y)e_i = 0$(2.1절의 1, 3)이므로

$$
\underbrace{\sum(y_i - \bar y)^2}_{\text{SST}} = \underbrace{\sum(\hat y_i - \bar y)^2}_{\text{SSR}} + \underbrace{\sum(y_i - \hat y_i)^2}_{\text{SSE}}
$$

이다. $\hat y_i - \bar y = b_1(x_i - \bar x)$이므로 $\text{SSR} = b_1^2S_{xx} = S_{xy}^2/S_{xx}$다.

| 요인 | 제곱합 | 자유도 | 평균제곱 | 기댓값 |
|---|---|---|---|---|
| 회귀 | SSR | 1 | MSR = SSR | $\sigma^2 + \beta_1^2S_{xx}$ |
| 잔차 | SSE | $n - 2$ | MSE | $\sigma^2$ |
| 계 | SST | $n - 1$ | | |

$E(\text{MSR}) = \text{Var}(b_1)S_{xx} + \beta_1^2S_{xx} = \sigma^2 + \beta_1^2S_{xx}$이므로, $\beta_1 = 0$이면 두 평균제곱의 기댓값이 같다. 그래서 $F = \text{MSR}/\text{MSE} \sim F(1, n - 2)$로 $H_0: \beta_1 = 0$을 검정한다. $F = b_1^2S_{xx}/s^2 = t^2$이므로 3절의 $t$검정과 같은 검정이다.

### 5.2 결정계수

$$
R^2 = \frac{\text{SSR}}{\text{SST}} = 1 - \frac{\text{SSE}}{\text{SST}}
$$

는 $y$의 변동 중 직선으로 설명되는 비율이다. 단순회귀에서는 $R^2 = S_{xy}^2/(S_{xx}S_{yy}) = r^2$로 표본상관계수의 제곱이다. 또 $R^2$은 $y$와 $\hat y$의 상관계수의 제곱과도 같다(중회귀에서도 성립).

$R^2$를 읽을 때 주의할 점이 셋 있다.

- $R^2$이 크다고 직선 모형이 맞는 것은 아니다. 곡선 자료에서도 $R^2$이 클 수 있다(잔차 그림으로 확인한다, [3편](/posts/reg-03-residual-analysis)).
- $R^2$은 $x$의 범위에 따라 달라진다. 같은 모형이라도 $x$를 넓게 뽑으면 $S_{xx}$가 커져 $R^2$이 커진다.
- 원점을 지나는 회귀에서는 $\bar y$를 기준으로 한 분해가 성립하지 않아 보통의 $R^2$과 비교할 수 없다(7절).

```r title="분산분석표와 R²"
anova(fit)
c(R2 = summary(fit)$r.squared, r제곱 = cor(x, y)^2, t제곱 = summary(fit)$coefficients[2, 3]^2)
```

```text
Analysis of Variance Table

Response: dist
          Df Sum Sq Mean Sq F value  Pr(>F)    
speed      1  21185   21185    89.6 1.5e-12 ***
Residuals 48  11354     237                    
---
Signif. codes:  0 ‘***’ 0.001 ‘**’ 0.01 ‘*’ 0.05 ‘.’ 0.1 ‘ ’ 1
      R2    r제곱    t제곱 
 0.65108  0.65108 89.56711
```

## 6. 상관분석과의 관계

표본상관계수 $r = S_{xy}/\sqrt{S_{xx}S_{yy}}$와 기울기는 $b_1 = r\,s_y/s_x$로 이어진다. 두 분석의 차이는 다음과 같다.

- 회귀는 $x$를 고정하고 $y$의 조건부 평균을 모형화한다. $y$를 $x$에 회귀한 기울기와 $x$를 $y$에 회귀한 기울기의 역수는 같지 않다($b_{y|x}\cdot b_{x|y} = r^2$).
- 상관은 $(x, y)$를 대칭으로 보고 직선 관계의 강도를 잰다.
- $H_0: \rho = 0$의 검정통계량 $t = r\sqrt{n - 2}/\sqrt{1 - r^2}$은 $H_0: \beta_1 = 0$의 $t$와 정확히 같다.

**평균으로의 회귀.** 표준화한 변수로 쓰면 $\hat z_y = r z_x$이고 $|r| < 1$이므로, 예측값은 항상 $x$보다 평균 쪽으로 당겨진다. 골턴이 아버지와 아들의 키에서 발견해 "회귀"라는 이름이 붙었다.

## 7. 원점을 지나는 회귀

이론적으로 $x = 0$이면 $y = 0$이어야 하는 경우 $y_i = \beta_1x_i + \varepsilon_i$를 쓴다. 정규방정식 $\sum x_i(y_i - b_1x_i) = 0$에서

$$
b_1 = \frac{\sum x_iy_i}{\sum x_i^2}, \qquad \text{Var}(b_1) = \frac{\sigma^2}{\sum x_i^2}, \qquad s^2 = \frac{\sum e_i^2}{n - 1}
$$

이다. 절편이 없으므로 $\sum e_i = 0$이 성립하지 않고, 분산분석은 $\sum y_i^2 = \sum\hat y_i^2 + \sum e_i^2$(**보정하지 않은** 제곱합)로 분해된다. R의 `summary`는 이때 $R^2 = \sum\hat y_i^2/\sum y_i^2$을 보고하므로 절편이 있는 모형의 $R^2$보다 크게 나오는 것이 보통이며, 두 값을 비교하면 안 된다.

```r title="원점 통과 회귀와 R²의 함정"
fit0 <- lm(dist ~ 0 + speed, data = cars)
c(b1 = coef(fit0), s = summary(fit0)$sigma,
  R2_원점 = summary(fit0)$r.squared, R2_절편 = summary(fit)$r.squared)
c(SSE_원점 = sum(resid(fit0)^2), SSE_절편 = sum(e^2))
```

```text
b1.speed        s  R2_원점  R2_절편 
 2.90913 16.25924  0.89629  0.65108 
SSE_원점 SSE_절편 
   12954    11354
```

원점 모형의 $R^2$이 더 크지만 잔차제곱합도 더 크다. 적합이 나아진 것이 아니라 기준(분모)이 바뀐 것이다. 절편을 뺄지는 $R^2$이 아니라 이론과 절편의 $t$검정, 잔차로 정한다.

## 비교

| 구간 | 대상 | 표준오차 | $n \to \infty$일 때 폭 |
|---|---|---|---|
| $\beta_1$의 신뢰구간 | 모수 | $s/\sqrt{S_{xx}}$ | 0으로 |
| 평균반응의 신뢰구간 | $E(y \mid x_0)$ | $s\sqrt{1/n + (x_0 - \bar x)^2/S_{xx}}$ | 0으로 |
| 예측구간 | 새 $y_0$ | $s\sqrt{1 + 1/n + (x_0 - \bar x)^2/S_{xx}}$ | $2z_{\alpha/2}\sigma$로 |
| 워킹-호텔링 띠 | 모든 $x$의 평균반응 | 평균반응과 같음, 임계값 $\sqrt{2F}$ | 0으로 |

| 검정 | 통계량 | 같은 것 |
|---|---|---|
| $H_0: \beta_1 = 0$ ($t$) | $b_1/\text{se}(b_1)$ | |
| 회귀 F | MSR/MSE | $t^2$ |
| $H_0: \rho = 0$ | $r\sqrt{n-2}/\sqrt{1-r^2}$ | 위의 $t$ |

## 요약

- $b_1 = S_{xy}/S_{xx}$, $b_0 = \bar y - b_1\bar x$. 잔차는 합이 0이고 $x$, $\hat y$와 직교한다.
- $\text{Var}(b_1) = \sigma^2/S_{xx}$, $s^2 = \text{SSE}/(n - 2)$는 불편. 최소제곱 추정량은 BLUE다(가우스-마르코프, 정규성 불필요).
- $t$, $F$ 추론과 예측구간은 정규성이 필요하고, 예측구간은 정규성 위반에 특히 민감하다.
- $F = t^2$, $R^2 = r^2$. $R^2$은 모형의 적절성을 말하지 않는다.
- 원점 회귀의 $R^2$은 절편 모형과 비교할 수 없다.

## 참고자료

- 김충락·강근석, 『회귀분석』 2판, 교우사.
- KOCW, 부산대학교 김충락, 회귀분석(I) 2021-1.
- Kutner, M. H. 외, *Applied Linear Statistical Models*, 5th ed., 1~4장.
