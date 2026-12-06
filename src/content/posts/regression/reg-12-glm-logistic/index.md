---
title: '회귀분석 - 일반화선형모형과 로지스틱회귀'
published: 2026-11-26
draft: false
description: '지수족 분포와 평균·분산 관계, 연결함수와 정준연결, 스코어 방정식과 피셔 스코어링이 반복재가중최소제곱(IRLS)이 됨을 유도하고, 편차와 피어슨 통계량, 가능도비·왈드 검정, GLM 잔차를 정리한다. 로지스틱회귀는 오즈비 해석, 이항자료와 이진자료의 적합도, 호스머-렘쇼 검정, 프로빗·보로그로그 연결, 완전분리를 다룬다.'
series: '회귀분석'
seriesOrder: 12
tags: ['통계학', '회귀분석', 'R']
---

김충락·강근석 『회귀분석』 2판과 KOCW 회귀분석(II) 9~10주 범위다. 지금까지는 반응이 연속이고 정규 오차를 갖는 모형이었다. 반응이 0/1, 비율, 계수일 때는 평균이 범위 제한을 받고($0 \le \mu \le 1$, $\mu > 0$) 분산이 평균에 따라 달라서 선형모형을 그대로 쓸 수 없다. **일반화선형모형(GLM)은** (1) 반응분포를 지수족으로 넓히고, (2) 평균의 변환이 선형이 되게 해 이 두 문제를 함께 푼다. 추정은 [9편](/posts/reg-09-boxcox-wls)의 가중최소제곱을 반복하는 것으로 귀결된다. 예시는 `MASS::birthwt`(산모 189명, 저체중아 출산 여부 `low`)다. 같은 주제의 응용 중심 정리는 [생명과학통계 로지스틱 회귀](/posts/biostat-logistic-regression)에 있다.

```r title="환경 설정"
options(digits = 4)
library(MASS)
bw <- transform(birthwt, race = factor(race, labels = c("백인", "흑인", "기타")),
                smoke = factor(smoke), ht = factor(ht), ui = factor(ui))
```

## 1. 지수족

### 1.1 정의

반응 $y$의 밀도가

$$
f(y; \theta, \phi) = \exp\left\{\frac{y\theta - b(\theta)}{a(\phi)} + c(y, \phi)\right\}
$$

꼴이면 **지수족**(지수분산족)이라 한다. $\theta$는 정준모수, $\phi$는 산포모수, $a(\phi)$는 보통 $\phi/w$($w$는 알려진 가중치)다.

**평균과 분산.** 로그가능도 $\ell = [y\theta - b(\theta)]/a(\phi) + c$에 대해 $E(\partial\ell/\partial\theta) = 0$, $E(\partial^2\ell/\partial\theta^2) + E[(\partial\ell/\partial\theta)^2] = 0$(정칙조건)을 쓰면

$$
\mu = E(y) = b'(\theta), \qquad \text{Var}(y) = b''(\theta)a(\phi) = V(\mu)a(\phi)
$$

이다. $V(\mu) = b''(\theta)$를 **분산함수**라 한다. 분산이 평균의 함수로 정해진다는 것이 GLM의 핵심 구조다.

| 분포 | $\theta$ | $b(\theta)$ | $a(\phi)$ | $V(\mu)$ | 정준연결 |
|---|---|---|---|---|---|
| 정규 $N(\mu, \sigma^2)$ | $\mu$ | $\theta^2/2$ | $\sigma^2$ | 1 | 항등 |
| 포아송 $P(\mu)$ | $\log\mu$ | $e^\theta$ | 1 | $\mu$ | 로그 |
| 이항 $B(m, \pi)/m$ | $\log\frac{\pi}{1 - \pi}$ | $\log(1 + e^\theta)$ | $1/m$ | $\mu(1 - \mu)$ | 로짓 |
| 감마 | $-1/\mu$ | $-\log(-\theta)$ | $1/\nu$ | $\mu^2$ | 역수 |

예를 들어 포아송은 $f(y) = e^{-\mu}\mu^y/y! = \exp\{y\log\mu - \mu - \log y!\}$이므로 $\theta = \log\mu$, $b(\theta) = e^\theta$이고 $b'' = e^\theta = \mu$이다.

### 1.2 GLM의 세 요소

1. **확률 요소:** $y_i$는 독립이고 지수족을 따른다.
2. **체계 요소:** 선형예측자 $\eta_i = \mathbf{x}_i'\boldsymbol\beta$.
3. **연결함수:** $g(\mu_i) = \eta_i$, $g$는 단조이고 미분 가능.

$g$가 $\theta = g(\mu)$, 곧 $\theta_i = \eta_i$가 되게 하는 연결을 **정준연결**이라 한다. 정준연결에서는 $\mathbf{X}'\mathbf{y}$가 $\boldsymbol\beta$의 충분통계량이 되고, 스코어 방정식이 $\mathbf{X}'(\mathbf{y} - \boldsymbol\mu) = \mathbf{0}$으로 단순해진다.

![설명변수에서 선형예측자 η를 만들고, 연결함수 g로 η와 평균 μ를 잇고, 반응 y는 평균 μ와 분산함수 V(μ)를 갖는 지수족을 따른다. 아래 표는 정규, 포아송, 이항의 정준연결과 분산함수](./figures/fig-reg-glm-parts.svg)

세 요소를 바꿔 끼우면 서로 다른 모형이 나온다. 선형회귀는 정규 분포에 항등 연결을, 포아송 회귀는 포아송 분포에 로그 연결을, 로지스틱회귀는 이항 분포에 로짓 연결을 쓴 경우다. 추정 방법(2절)과 검정 방법(3절)은 세 모형에 똑같이 적용된다.

## 2. 추정

### 2.1 스코어 방정식

$\ell(\boldsymbol\beta) = \sum_i[y_i\theta_i - b(\theta_i)]/a_i(\phi)$를 연쇄법칙으로 미분한다. $\partial\theta_i/\partial\mu_i = 1/V(\mu_i)$, $\partial\mu_i/\partial\eta_i = 1/g'(\mu_i)$이므로

$$
\frac{\partial\ell}{\partial\beta_j} = \sum_i\frac{(y_i - \mu_i)}{a_i(\phi)V(\mu_i)g'(\mu_i)}x_{ij} = 0
$$

이다. 행렬로 $\mathbf{X}'\mathbf{W}\mathbf{G}(\mathbf{y} - \boldsymbol\mu) = \mathbf{0}$, 여기서

$$
\mathbf{W} = \text{diag}\left(\frac{1}{a_i(\phi)V(\mu_i)g'(\mu_i)^2}\right), \qquad \mathbf{G} = \text{diag}(g'(\mu_i))
$$

이다. 산포모수 $\phi$는 방정식에서 약분되므로(모든 $a_i$가 같은 $\phi$를 공유하면) $\boldsymbol\beta$의 추정에 영향을 주지 않는다.

### 2.2 피셔 스코어링 = IRLS

뉴턴-랩슨에서 헤시안을 그 기댓값(음의 피셔 정보 $-\mathbf{X}'\mathbf{WX}$)으로 바꾼 **피셔 스코어링**은

$$
\boldsymbol\beta^{(t+1)} = \boldsymbol\beta^{(t)} + (\mathbf{X}'\mathbf{WX})^{-1}\mathbf{X}'\mathbf{WG}(\mathbf{y} - \boldsymbol\mu)
$$

이다. 양변에 $\mathbf{X}'\mathbf{WX}$를 곱하고 $\mathbf{X}\boldsymbol\beta^{(t)} = \boldsymbol\eta$를 쓰면

$$
\boldsymbol\beta^{(t+1)} = (\mathbf{X}'\mathbf{WX})^{-1}\mathbf{X}'\mathbf{Wz}, \qquad z_i = \eta_i + (y_i - \mu_i)g'(\mu_i)
$$

이다. 매 단계는 **작업반응** $\mathbf{z}$를 가중치 $\mathbf{W}$로 가중최소제곱 회귀하는 것이다. $z_i$는 $g(y_i)$를 $\mu_i$ 근방에서 일차 근사한 값이고, $W_i^{-1}$은 그 근사의 분산이다. 그래서 **반복재가중최소제곱(IRLS)이라** 한다. 정준연결에서는 관측 헤시안과 기대 헤시안이 같아 피셔 스코어링이 뉴턴-랩슨과 일치한다.

수렴하면 $\text{Cov}(\hat{\boldsymbol\beta}) \approx (\mathbf{X}'\hat{\mathbf{W}}\mathbf{X})^{-1}$(피셔 정보의 역행렬)이고, 대표본에서 $\hat{\boldsymbol\beta}$는 근사적으로 정규다.

```r title="로지스틱회귀를 IRLS로 직접 적합하고 glm과 비교"
fit <- glm(low ~ age + lwt + race + smoke + ht + ui, family = binomial, data = bw)
X <- model.matrix(fit); y <- bw$low
b <- rep(0, ncol(X))
for (it in 1:25) {
  eta <- drop(X %*% b); mu <- 1 / (1 + exp(-eta))
  w <- mu * (1 - mu)                     # 로짓: g'(μ) = 1/(μ(1-μ)), V(μ) = μ(1-μ)
  z <- eta + (y - mu) / w
  b_new <- drop(solve(t(X) %*% (w * X), t(X) %*% (w * z)))
  if (max(abs(b_new - b)) < 1e-10) break
  b <- b_new
}
cbind(IRLS = b_new, glm = coef(fit), se_IRLS = sqrt(diag(solve(t(X) %*% (w * X)))), se_glm = summary(fit)$coefficients[, 2])
c(반복수 = it)
```

```text
                IRLS      glm  se_IRLS   se_glm
(Intercept)  0.43724  0.43724 1.191942 1.191931
age         -0.01826 -0.01826 0.035354 0.035354
lwt         -0.01629 -0.01629 0.006859 0.006859
race흑인     1.28064  1.28064 0.526699 0.526695
race기타     0.90188  0.90188 0.434367 0.434362
smoke1       1.02757  1.02757 0.393935 0.393931
ht1          1.85762  1.85762 0.688853 0.688848
ui1          0.89539  0.89539 0.448496 0.448494
반복수 
     6
```

## 3. 편차와 검정

### 3.1 편차

**포화모형**(관측값마다 모수 하나, $\hat\mu_i = y_i$)과 현재 모형의 로그가능도 차이의 두 배를 **척도화 편차**라 한다.

$$
D^*(\mathbf{y}; \hat{\boldsymbol\mu}) = 2[\ell(\mathbf{y}; \mathbf{y}) - \ell(\hat{\boldsymbol\mu}; \mathbf{y})] = \frac{D(\mathbf{y}; \hat{\boldsymbol\mu})}{\phi}
$$

$D$를 **편차**라 한다. 정규분포에서 $D = \sum(y_i - \hat\mu_i)^2 = \text{SSE}$이다. 편차는 GLM에서 SSE의 역할을 한다.

| 분포 | 편차 $D$ |
|---|---|
| 정규 | $\sum(y_i - \hat\mu_i)^2$ |
| 포아송 | $2\sum[y_i\log(y_i/\hat\mu_i) - (y_i - \hat\mu_i)]$ |
| 이항 ($m_i$회 중 $y_i$) | $2\sum\left[y_i\log\frac{y_i}{\hat\mu_i} + (m_i - y_i)\log\frac{m_i - y_i}{m_i - \hat\mu_i}\right]$ |

**피어슨 통계량** $X^2 = \sum(y_i - \hat\mu_i)^2/V(\hat\mu_i)$은 편차의 대안이다. 모형이 맞고 각 칸의 기대도수가 충분히 크면 둘 다 근사적으로 $\chi^2(n - p)$를 따른다. 산포모수가 미지이면 $\hat\phi = X^2/(n - p)$로 추정한다(준가능도, 과대산포).

### 3.2 모형 비교

중첩된 두 모형(축소 $R$, 완전 $F$, 모수 차이 $q$)의 가능도비 통계량은 편차의 차이다.

$$
D_R^* - D_F^* = 2[\ell_F - \ell_R] \;\dot\sim\; \chi^2(q)
$$

포화모형의 로그가능도가 약분되므로, 적합도 검정과 달리 이 근사는 이진자료에서도 잘 맞는다. $\phi$를 추정해야 하면 $F = [(D_R - D_F)/q]/\hat\phi$를 $F(q, n - p)$와 비교한다. **왈드 검정** $z = \hat\beta_j/\text{se}(\hat\beta_j)$은 한 번의 적합으로 되지만, 계수가 크거나 표본이 작으면 가능도비 검정보다 부정확하다(하욱-도너 효과: 효과가 매우 크면 표준오차가 더 빨리 커져 $z$가 오히려 작아진다).

### 3.3 잔차

- **피어슨 잔차:** $r_i^P = (y_i - \hat\mu_i)/\sqrt{V(\hat\mu_i)}$. 제곱합이 $X^2$.
- **편차 잔차:** $r_i^D = \text{sign}(y_i - \hat\mu_i)\sqrt{d_i}$, $d_i$는 편차에 대한 $i$번째 기여. 제곱합이 $D$.
- 각각을 $\sqrt{1 - h_{ii}}$로 나눠 표준화한다. $h_{ii}$는 마지막 IRLS 단계의 모자행렬 $\mathbf{W}^{1/2}\mathbf{X}(\mathbf{X}'\mathbf{WX})^{-1}\mathbf{X}'\mathbf{W}^{1/2}$의 대각원소다.

이진자료에서는 잔차가 두 곡선 위에 놓여(y = 0, 1) 그림으로 보기 어렵다. 적합값으로 묶은 평균 잔차를 보거나, 4절의 호스머-렘쇼 검정을 쓴다.

## 4. 로지스틱회귀

### 4.1 모형과 해석

$$
\log\frac{\pi_i}{1 - \pi_i} = \mathbf{x}_i'\boldsymbol\beta, \qquad \pi_i = \frac{e^{\mathbf{x}_i'\boldsymbol\beta}}{1 + e^{\mathbf{x}_i'\boldsymbol\beta}}
$$

$\beta_j$는 다른 변수를 고정했을 때 $x_j$가 한 단위 커질 때의 **로그 오즈비**이고, $e^{\beta_j}$가 오즈비다. 오즈비는 $x$의 값과 무관하게 일정하지만, 확률의 변화량 $\partial\pi/\partial x_j = \beta_j\pi(1 - \pi)$는 $\pi$에 따라 달라서 $\pi = 0.5$ 근처에서 가장 크다.

로지스틱회귀의 장점 하나는 **사례-대조 연구**에서도 기울기를 일치추정한다는 것이다. 결과($y$)에 따라 표본을 뽑아도 절편만 바뀌고 오즈비는 그대로다.

```r title="birthwt: 오즈비와 95% 신뢰구간 (왈드)"
or <- exp(cbind(OR = coef(fit), confint.default(fit)))
round(or, 3)
```

```text
               OR 2.5 % 97.5 %
(Intercept) 1.548 0.150 16.013
age         0.982 0.916  1.052
lwt         0.984 0.971  0.997
race흑인    3.599 1.282 10.104
race기타    2.464 1.052  5.773
smoke1      2.794 1.291  6.048
ht1         6.408 1.661 24.723
ui1         2.448 1.016  5.897
```

흡연 산모는 다른 조건이 같을 때 저체중아 출산 오즈가 약 2.8배(95% 구간 1.3~6.0)이고, 고혈압(`ht`)은 약 6.4배다. 고혈압 산모가 12명뿐이라 구간이 1.7~24.7로 넓다. 산모 체중(`lwt`, 파운드)은 1파운드당 오즈비 0.98로, 10파운드 늘면 $0.984^{10} \approx 0.85$배다.

```r title="가능도비 검정: 인종 변수 전체 (q = 2)와 모형 전체"
fit0 <- update(fit, . ~ . - race)
anova(fit0, fit, test = "Chisq")
c(D_null = fit$null.deviance, D_model = deviance(fit), LR = fit$null.deviance - deviance(fit),
  df = fit$df.null - fit$df.residual)
```

```text
Analysis of Deviance Table

Model 1: low ~ age + lwt + smoke + ht + ui
Model 2: low ~ age + lwt + race + smoke + ht + ui
  Resid. Df Resid. Dev Df Deviance Pr(>Chi)  
1       183        212                       
2       181        204  2     7.83     0.02 *
---
Signif. codes:  0 ‘***’ 0.001 ‘**’ 0.01 ‘*’ 0.05 ‘.’ 0.1 ‘ ’ 1
 D_null D_model      LR      df 
 234.67  203.95   30.72    7.00
```

인종 두 가변수를 함께 빼면 편차가 7.83 늘고($\chi^2(2)$, $p = 0.02$), 인종 효과가 유의하다. 모형 전체의 가능도비 통계량은 30.7(자유도 7)이다.

### 4.2 이항자료와 이진자료의 적합도

같은 설명변수 값을 가진 관측이 많아 $m_i$회 중 $y_i$회로 묶을 수 있으면(**이항자료**) 편차가 적합도 검정이 된다. 칸이 고정되고 $m_i \to \infty$이면 $D \;\dot\sim\; \chi^2(n_{\text{칸}} - p)$이다.

반면 $m_i = 1$인 **이진자료**에서는 편차가 적합도를 말해 주지 못한다. 포화모형의 로그가능도가 0이므로 $D = -2\sum[y_i\log\hat\pi_i + (1 - y_i)\log(1 - \hat\pi_i)]$인데, 정준연결에서 스코어 방정식을 쓰면 이것이 $\hat{\boldsymbol\pi}$만의 함수가 되어 $y$와 적합값의 차이에 대한 정보가 없다. 관측 수가 늘면 모수 수도 늘어 점근 이론도 성립하지 않는다.

**호스머-렘쇼 검정.** 적합확률 $\hat\pi_i$의 크기순으로 자료를 $G$개(보통 10개) 묶음으로 나누고, 각 묶음의 관측 사건 수 $O_g$와 기대 사건 수 $E_g = \sum_{i \in g}\hat\pi_i$를 비교한다.

$$
\hat C = \sum_{g=1}^G\frac{(O_g - E_g)^2}{E_g(1 - \bar\pi_g)} \;\dot\sim\; \chi^2(G - 2)
$$

$\bar\pi_g$는 묶음의 평균 적합확률이다. 묶는 방법에 따라 결과가 달라지는 약점이 있다.

```r title="호스머-렘쇼 검정 (G = 10)"
ph <- fitted(fit)
grp <- cut(ph, breaks = quantile(ph, 0:10 / 10), include.lowest = TRUE)
O <- tapply(y, grp, sum); E <- tapply(ph, grp, sum); m <- tapply(y, grp, length)
HL <- sum((O - E)^2 / (E * (1 - E / m)))
c(HL = HL, df = 8, p값 = pchisq(HL, 8, lower.tail = FALSE))
rbind(관측 = O, 기대 = round(E, 1))
```

```text
    HL     df    p값 
10.907  8.000  0.207 
     [0.029,0.0905] (0.0905,0.137] (0.137,0.21] (0.21,0.257] (0.257,0.287]
관측            0.0            2.0          7.0          2.0           5.0
기대            1.2            2.1          3.3          4.5           5.2
     (0.287,0.318] (0.318,0.36] (0.36,0.481] (0.481,0.601] (0.601,0.831]
관측           5.0          9.0          6.0           9.0          14.0
기대           5.4          6.4          7.7          10.3          12.9
```

$p = 0.21$로 적합결여의 증거는 없다. 다만 가장 낮은 묶음에서 기대 1.2에 관측 0, 중간 묶음 하나에서 기대 3.3에 관측 7처럼 칸별 차이는 있다. 기대도수가 작은 칸이 있어 $\chi^2$ 근사도 거칠다.

### 4.3 다른 연결함수

이진 반응의 연결함수는 $\pi = F(\eta)$인 누적분포함수 $F$로 볼 수 있다. 잠재변수 $y^* = \mathbf{x}'\boldsymbol\beta + \varepsilon$이 0을 넘으면 $y = 1$이라고 하면 $\varepsilon$의 분포가 $F$다.

| 연결 | $g(\pi)$ | $\varepsilon$의 분포 | 특징 |
|---|---|---|---|
| 로짓 | $\log\frac{\pi}{1 - \pi}$ | 로지스틱 | 정준연결, 오즈비 해석 |
| 프로빗 | $\Phi^{-1}(\pi)$ | 표준정규 | 계수가 로짓의 약 1/1.6~1/1.8 |
| 보로그로그 | $\log[-\log(1 - \pi)]$ | 극값(곰페르츠) | 비대칭, 생존·발생 자료 |

로짓과 프로빗은 $\pi$가 0.1~0.9 범위에서 거의 구별되지 않는다. 로지스틱분포의 표준편차가 $\pi/\sqrt3 \approx 1.81$이므로 계수 비율이 대략 그 정도다.

### 4.4 완전분리

어떤 설명변수의 선형결합이 $y = 0$과 $y = 1$을 완벽히 가르면, 가능도가 $\lVert\boldsymbol\beta\rVert \to \infty$에서 상한 1에 다가갈 뿐 최댓값이 없다. MLE가 존재하지 않고, 소프트웨어는 매우 큰 계수와 표준오차를 내며 경고한다. 표본이 작고 설명변수가 많거나 희귀한 범주가 있을 때 생긴다. 해법은 변수를 줄이거나 범주를 합치는 것, 또는 벌점을 주는 것(퍼스 보정, [능형 벌점](/posts/reg-11-ridge-lasso-stein))이다.

```r title="로짓과 프로빗 비교"
pr <- glm(formula(fit), family = binomial(link = "probit"), data = bw)
round(cbind(로짓 = coef(fit), 프로빗 = coef(pr), 비율 = coef(fit) / coef(pr)), 3)
c(편차_로짓 = deviance(fit), 편차_프로빗 = deviance(pr))
```

```text
              로짓 프로빗  비율
(Intercept)  0.437  0.254 1.722
age         -0.018 -0.012 1.534
lwt         -0.016 -0.010 1.701
race흑인     1.281  0.761 1.684
race기타     0.902  0.535 1.686
smoke1       1.028  0.629 1.633
ht1          1.858  1.113 1.669
ui1          0.895  0.544 1.647
  편차_로짓 편차_프로빗 
      203.9       203.6
```

계수 비율이 1.5~1.7이고, 두 모형의 편차는 203.9와 203.6으로 거의 같다. 이 자료에서는 어느 연결을 써도 적합이 같고, 해석이 쉬운 로짓을 쓰면 된다.

## 비교

| | 선형회귀 | GLM |
|---|---|---|
| 분포 | 정규 | 지수족 |
| 평균 구조 | $\mu = \mathbf{x}'\boldsymbol\beta$ | $g(\mu) = \mathbf{x}'\boldsymbol\beta$ |
| 분산 | $\sigma^2$ (상수) | $\phi V(\mu)$ |
| 추정 | 최소제곱 (닫힌 식) | MLE (IRLS) |
| 적합의 척도 | SSE | 편차 |
| 모형 비교 | F검정 (정확) | 편차 차이의 $\chi^2$ (근사) |
| 개별 계수 | $t$ (정확) | 왈드 $z$ (근사) |

| 이항 GLM 적합도 | 이항자료 ($m_i$ 큼) | 이진자료 ($m_i = 1$) |
|---|---|---|
| 편차 $\sim\chi^2$ | 예 | 아니오 |
| 피어슨 $X^2$ | 예 | 아니오 |
| 호스머-렘쇼 | 가능 | 표준 방법 |
| 편차 차이(모형 비교) | 예 | 예 |

## 정리

- 지수족에서 $\mu = b'(\theta)$, $\text{Var}(y) = \phi V(\mu)$다. GLM은 분포, 선형예측자, 연결함수로 정해진다.
- 피셔 스코어링은 작업반응 $z = \eta + (y - \mu)g'(\mu)$를 가중치 $1/[V(\mu)g'(\mu)^2]$로 회귀하는 IRLS다.
- 편차는 SSE의 일반화다. 모형 비교는 편차 차이로 하고, 이진자료의 적합도는 편차가 아니라 호스머-렘쇼로 본다.
- 로지스틱 계수는 로그 오즈비다. 완전분리가 있으면 MLE가 존재하지 않는다.

## 참고자료

- 김충락·강근석, 『회귀분석』 2판, 교우사.
- KOCW, 부산대학교 김충락, 회귀분석(II) 2021-2.
- McCullagh, P., Nelder, J. A. (1989). *Generalized Linear Models*, 2nd ed., Chapman & Hall.
- Agresti, A. (2013). *Categorical Data Analysis*, 3rd ed., Wiley.
- Hosmer, D. W., Lemeshow, S., Sturdivant, R. X. (2013). *Applied Logistic Regression*, 3rd ed., Wiley.
