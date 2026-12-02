---
title: '회귀분석 - 비선형회귀와 비모수회귀'
published: 2026-11-29
draft: false
description: '모수에 대해 비선형인 회귀의 최소제곱과 가우스-뉴턴 알고리즘, 점근 추론을 정리한 뒤, 회귀함수의 형태를 가정하지 않는 비모수회귀로 넘어가 커널추정(나다라야-왓슨, 국소선형)의 편향·분산과 띠폭 선택, 직교급수 추정, 회귀 스플라인과 평활 스플라인, 다변량 비모수회귀와 가법모형을 다룬다.'
series: '회귀분석'
seriesOrder: 14
tags: ['통계학', '회귀분석', 'R']
---

김충락·강근석 『회귀분석』 2판과 KOCW 회귀분석(II)의 비선형회귀(강의 개요)와 12~14주 범위(커널추정, 급수추정, 스플라인)다. 지금까지의 모형은 모두 $E(y \mid x)$가 모수에 대해 선형이었다. 이 글은 두 방향으로 그 가정을 푼다. **비선형회귀**는 이론이 정해 준 비선형 함수 $f(x; \boldsymbol\theta)$의 모수를 추정하고, **비모수회귀**는 함수의 형태 자체를 자료에서 추정한다. 예시는 효소 반응 속도 자료 `Puromycin`과 오토바이 충돌 실험 자료 `MASS::mcycle`(충돌 후 시간 `times`, 머리 가속도 `accel`)이다. 응용 중심의 스플라인·GAM 정리는 [데이터 마이닝 비선형 모형](/posts/dm-nonlinear)에 있다.

```r title="환경 설정"
options(digits = 4)
library(MASS); library(splines); library(KernSmooth)
```

## 1. 비선형회귀

### 1.1 모형과 최소제곱

$$
y_i = f(\mathbf{x}_i; \boldsymbol\theta) + \varepsilon_i, \qquad \varepsilon_i \sim (0, \sigma^2)
$$

에서 $f$가 $\boldsymbol\theta$에 대해 비선형이다. 예를 들어 미카엘리스-멘텐 식 $f(x; V, K) = Vx/(K + x)$는 기질 농도 $x$에서의 반응 속도이고, $V$는 최대 속도, $K$는 속도가 $V/2$가 되는 농도다. 최소제곱 $S(\boldsymbol\theta) = \sum[y_i - f(\mathbf{x}_i; \boldsymbol\theta)]^2$을 최소화하면 정규방정식은

$$
\sum_i[y_i - f(\mathbf{x}_i; \boldsymbol\theta)]\frac{\partial f(\mathbf{x}_i; \boldsymbol\theta)}{\partial\theta_j} = 0, \quad j = 1, \dots, p
$$

으로 $\boldsymbol\theta$에 대해 비선형이라 닫힌 해가 없다.

**선형화 변환의 함정.** 미카엘리스-멘텐은 $1/y = 1/V + (K/V)(1/x)$로 바꾸면 선형이 된다(라인위버-버크). 그러나 원래 척도의 등분산 오차가 $1/y$ 척도에서는 크게 이분산이 되고, 작은 $y$(작은 $x$)의 관측이 지나치게 큰 영향을 가진다. 변환은 좋은 **출발값**을 얻는 데만 쓰고, 추정은 원래 척도의 비선형 최소제곱으로 한다.

### 1.2 가우스-뉴턴 알고리즘

현재 값 $\boldsymbol\theta^{(t)}$ 근방에서 $f$를 일차 테일러 전개한다.

$$
f(\mathbf{x}_i; \boldsymbol\theta) \approx f(\mathbf{x}_i; \boldsymbol\theta^{(t)}) + \mathbf{F}_i'(\boldsymbol\theta - \boldsymbol\theta^{(t)}), \qquad F_{ij} = \left.\frac{\partial f(\mathbf{x}_i; \boldsymbol\theta)}{\partial\theta_j}\right|_{\boldsymbol\theta^{(t)}}
$$

그러면 $\mathbf{r}^{(t)} = \mathbf{y} - \mathbf{f}(\boldsymbol\theta^{(t)})$를 $\mathbf{F}$에 선형회귀하는 문제가 되어

$$
\boldsymbol\theta^{(t+1)} = \boldsymbol\theta^{(t)} + (\mathbf{F}'\mathbf{F})^{-1}\mathbf{F}'\mathbf{r}^{(t)}
$$

이다. $\mathbf{F}$는 $n \times p$ 야코비안으로, 선형모형의 설계행렬 역할을 한다. 뉴턴-랩슨과 비교하면 헤시안 $\nabla^2S = 2\mathbf{F}'\mathbf{F} - 2\sum r_i\nabla^2f_i$에서 잔차가 곱해진 둘째 항을 버린 것이다. 잔차가 작거나 $f$가 거의 선형이면 그 항이 작아 빠르게 수렴한다.

실제로는 한 단계에서 $S$가 늘어날 수 있으므로 **단계 절반 줄이기**(증분을 $1/2, 1/4, \dots$배 해서 $S$가 줄어드는 것을 택함)나 **레벤버그-마콰트**($\mathbf{F}'\mathbf{F} + \lambda\mathbf{I}$, 능형회귀와 같은 안정화)를 쓴다. 비선형 최소제곱은 국소해가 있을 수 있으므로 출발값이 중요하다.

### 1.3 추론

수렴값 $\hat{\boldsymbol\theta}$에서 계산한 야코비안 $\hat{\mathbf{F}}$로

$$
\hat{\boldsymbol\theta} \;\dot\sim\; N(\boldsymbol\theta, \sigma^2(\hat{\mathbf{F}}'\hat{\mathbf{F}})^{-1}), \qquad s^2 = \frac{S(\hat{\boldsymbol\theta})}{n - p}
$$

이다. 선형모형의 결과에서 $\mathbf{X}$를 $\hat{\mathbf{F}}$로 바꾼 것이며, 정확한 분포가 아니라 대표본 근사다. 근사의 질은 $f$의 곡률에 달려 있다. 중첩 모형의 비교는 $F = [(S_R - S_F)/q]/s_F^2$를 근사적으로 $F(q, n - p)$와 비교한다.

```r title="Puromycin(처리군): 가우스-뉴턴 직접 구현과 nls 비교"
pur <- subset(Puromycin, state == "treated"); x <- pur$conc; y <- pur$rate
# 출발값: 라인위버-버크 선형화
lb <- coef(lm(I(1 / y) ~ I(1 / x))); th <- c(V = 1 / lb[[1]], K = lb[[2]] / lb[[1]])
th0 <- th
for (it in 1:50) {
  f <- th[1] * x / (th[2] + x)
  F <- cbind(x / (th[2] + x), -th[1] * x / (th[2] + x)^2)   # ∂f/∂V, ∂f/∂K
  r <- y - f; step <- drop(solve(crossprod(F), crossprod(F, r)))
  S0 <- sum(r^2); a <- 1
  while (sum((y - (th[1] + a * step[1]) * x / (th[2] + a * step[2] + x))^2) > S0 && a > 1e-4) a <- a / 2
  th <- th + a * step
  if (max(abs(a * step / th)) < 1e-10) break
}
fit <- nls(rate ~ V * conc / (K + conc), data = pur, start = list(V = 200, K = 0.1))
s2 <- sum((y - th[1] * x / (th[2] + x))^2) / (length(y) - 2)
rbind(출발값_선형화 = th0, 가우스뉴턴 = th, nls = coef(fit))
rbind(se_직접 = sqrt(diag(s2 * solve(crossprod(F)))), se_nls = summary(fit)$coefficients[, 2])
c(반복수 = it)
```

```text
                  V       K
출발값_선형화 195.8 0.04841
가우스뉴턴    212.7 0.06412
nls           212.7 0.06412
            V        K
se_직접 6.947 0.008281
se_nls  6.947 0.008281
반복수 
    12
```

선형화로 얻은 출발값은 $V$를 작게 잡는다. 비선형 최소제곱은 최대 속도를 약 213, 반포화 농도를 약 0.064로 추정한다.

## 2. 비모수회귀의 틀

$y_i = m(x_i) + \varepsilon_i$에서 $m$이 매끄럽다는 것 외에는 가정하지 않는다. 대부분의 비모수 추정량은 **선형평활기**다.

$$
\hat m(x) = \sum_i\ell_i(x)y_i, \qquad \hat{\mathbf{m}} = \mathbf{S}\mathbf{y}
$$

가중치 $\ell_i(x)$는 $x$에만 의존한다. $\mathbf{S}$는 모자행렬의 역할을 하고, 유효자유도는 $\text{df} = \text{tr}(\mathbf{S})$이다. 모든 방법에는 매끄러움을 조절하는 모수(띠폭 $h$, 항의 수 $J$, 벌점 $\lambda$)가 하나 있고, 이것이 편향-분산 균형을 정한다. 선택은 교차검증으로 한다. 선형평활기에서는 LOOCV가 한 번의 적합으로 계산된다.

$$
\text{CV} = \frac1n\sum_i\left(\frac{y_i - \hat m(x_i)}{1 - S_{ii}}\right)^2, \qquad \text{GCV} = \frac{\frac1n\sum(y_i - \hat m(x_i))^2}{(1 - \text{tr}(\mathbf{S})/n)^2}
$$

## 3. 커널추정

### 3.1 나다라야-왓슨 추정량

$x$ 근처의 점들에 가중치를 주어 평균을 낸다. 커널 $K$(대칭 밀도, 예: 정규, 에파네치니코프 $\frac34(1 - u^2)_+$)와 띠폭 $h$로

$$
\hat m_{NW}(x) = \frac{\sum_iK\left(\frac{x_i - x}{h}\right)y_i}{\sum_iK\left(\frac{x_i - x}{h}\right)}
$$

이다. 이것은 $\sum_iK_h(x_i - x)(y_i - \beta_0)^2$을 최소화하는 $\hat\beta_0$, 곧 **국소 상수** 적합이다.

### 3.2 국소선형 추정량

국소 상수 대신 국소 직선을 적합한다.

$$
(\hat\beta_0, \hat\beta_1) = \arg\min\sum_iK_h(x_i - x)[y_i - \beta_0 - \beta_1(x_i - x)]^2, \qquad \hat m_{LL}(x) = \hat\beta_0
$$

$x$마다 가중최소제곱([9편](/posts/reg-09-boxcox-wls))을 한 번씩 푸는 것이다.

### 3.3 편향과 분산

$x$가 밀도 $f$에서 뽑히고, $\mu_2 = \int u^2K(u)\,du$, $R(K) = \int K^2$이라 하자. $h \to 0$, $nh \to \infty$일 때 내부점에서

$$
\text{Bias}[\hat m_{NW}(x)] \approx h^2\mu_2\left[\frac{m''(x)}{2} + \frac{m'(x)f'(x)}{f(x)}\right], \qquad
\text{Bias}[\hat m_{LL}(x)] \approx h^2\mu_2\frac{m''(x)}{2}
$$

$$
\text{Var}[\hat m(x)] \approx \frac{\sigma^2R(K)}{nhf(x)} \quad (\text{두 추정량 공통})
$$

이다. 분산은 창 안의 유효 관측 수 $nhf(x)$에 반비례하고, 편향은 창 안에서 $m$이 휘는 정도($h^2m''$)에 비례한다. 나다라야-왓슨에는 **설계 편향** $m'f'/f$가 더 있다. $x$의 밀도가 기울어 있으면 창 안의 점들이 한쪽에 몰려 평균이 치우친다. 국소선형은 기울기를 함께 적합해 이것을 없애고, 경계에서도 편향이 $O(h)$가 아니라 $O(h^2)$로 유지된다. 그래서 국소선형이 표준이다.

**최적 띠폭.** 점별 MSE $\approx C_1h^4 + C_2/(nh)$를 $h$로 미분하면 $h_{\text{opt}} \propto n^{-1/5}$이고 그때 MSE $\propto n^{-4/5}$이다. 모수 모형의 $n^{-1}$보다 느린 것이 형태를 가정하지 않은 대가다.

**띠폭 선택.** 교차검증, 또는 $C_1$, $C_2$의 미지량($m''$, $\sigma^2$)을 예비 추정해 대입하는 **플러그인** 방법(루퍼트-쉬더-완드)이 있다. `KernSmooth::dpill`이 후자다.

```r title="mcycle: 나다라야-왓슨과 국소선형, 플러그인 띠폭"
mc <- mcycle; x <- mc$times; y <- mc$accel
h <- dpill(x, y)
nw <- function(x0, h) sapply(x0, function(t) { w <- dnorm((x - t) / h); sum(w * y) / sum(w) })
ll <- locpoly(x, y, bandwidth = h, degree = 1, gridsize = 200)
c(플러그인_h = h)
```

```text
플러그인_h 
     1.445
```

```r base title="mcycle: 커널 회귀 추정"
plot(x, y, pch = 16, col = "grey55", xlab = "충돌 후 시간 (ms)", ylab = "가속도 (g)")
g <- seq(min(x), max(x), length.out = 200)
lines(g, nw(g, h), lwd = 2, col = "steelblue")
lines(ll$x, ll$y, lwd = 2, col = "firebrick")
lines(g, nw(g, 4 * h), lwd = 2, lty = 2, col = "grey30")
legend("bottomright", c("나다라야-왓슨 (h)", "국소선형 (h)", "나다라야-왓슨 (4h, 과평활)"),
       col = c("steelblue", "firebrick", "grey30"), lty = c(1, 1, 2), lwd = 2, bty = "n")
```
![커널 회귀](./images/kernel.png)

플러그인 띠폭은 $h = 1.45$ms다. 띠폭을 4배로 키우면 골짜기가 얕아지고 봉우리가 뭉개진다($m''$가 큰 곳의 편향). 이 자료는 앞쪽(0~15ms)은 분산이 작고 뒤쪽은 커서, 고정 띠폭 하나로는 양쪽에 다 맞추기 어렵다. 그럴 때는 $x$마다 띠폭을 바꾸는 가변 띠폭(예: 최근접 이웃 띠폭의 `loess`)을 쓴다.

## 4. 급수추정

$m$을 정규직교 기저 $\{\phi_j\}$(푸리에, 르장드르 다항식 등)로 전개하고 앞의 $J$개만 쓴다.

$$
m(x) = \sum_{j=0}^\infty\theta_j\phi_j(x) \approx \sum_{j=0}^J\theta_j\phi_j(x)
$$

계수는 $\phi_0, \dots, \phi_J$를 설명변수로 한 최소제곱으로 추정한다. 자료점에서 기저가 직교에 가까우면 $\hat\theta_j \approx \frac1n\sum y_i\phi_j(x_i)$로 계수마다 따로 추정된다([8편](/posts/reg-08-dummy-polynomial)의 직교다항식과 같은 생각이다).

- **분산:** 추정할 계수가 $J + 1$개이므로 대략 $\sigma^2(J + 1)/n$.
- **편향:** 잘라 낸 꼬리 $\sum_{j > J}\theta_j^2$. $m$이 매끄러울수록 $\theta_j$가 빨리 줄어 편향이 작다.

$J$가 매끄러움 모수다. $J$를 CV나 $C_p$로 고르거나, 작은 계수를 0으로 만드는 임계(웨이블릿 축소, [11편](/posts/reg-11-ridge-lasso-stein)의 연점 임계와 같다)를 쓴다. 급수추정은 전역 기저를 쓰므로 국소적으로 급변하는 함수에는 많은 항이 필요하다.

```r title="코사인 급수 추정: J를 GCV로 선택"
u <- (x - min(x)) / diff(range(x))                     # [0, 1]로
cosb <- function(u, J) cbind(1, sapply(seq_len(J), function(j) sqrt(2) * cos(pi * j * u)))
gcvJ <- sapply(1:30, function(J) { f <- lm(y ~ 0 + cosb(u, J)); mean(resid(f)^2) / (1 - (J + 1) / length(y))^2 })
Jhat <- which.min(gcvJ)
c(J_GCV = Jhat)
```

```text
J_GCV 
    9
```

## 5. 스플라인

### 5.1 회귀 스플라인

매듭 $\xi_1 < \cdots < \xi_K$에서 이어지는 구간별 3차 다항식으로, 매듭에서 함수값과 1, 2차 도함수가 연속인 것을 **3차 스플라인**이라 한다. [8편](/posts/reg-08-dummy-polynomial)의 구간별 선형회귀를 3차로 올린 것이다. 기저는

$$
1, x, x^2, x^3, (x - \xi_1)_+^3, \dots, (x - \xi_K)_+^3 \quad (\text{절단 거듭제곱 기저}, K + 4\text{개})
$$

이고, 수치적으로는 같은 공간을 생성하면서 국소적이고 안정적인 **B-스플라인** 기저(`bs()`)를 쓴다. 양 끝 매듭 밖에서 선형이 되도록 제약한 **자연 3차 스플라인**(`ns()`)은 경계에서의 분산이 작다. 매듭의 수와 위치가 매끄러움 모수이고, 보통 분위수에 둔다. 기저가 정해지면 보통의 선형모형이므로 모든 추론 도구가 그대로 쓰인다.

### 5.2 평활 스플라인

매듭 선택을 피하는 방법이다.

$$
\hat m = \arg\min_m\sum_i[y_i - m(x_i)]^2 + \lambda\int m''(t)^2\,dt
$$

첫 항은 적합도, 둘째 항은 곡률에 대한 벌점이다. $\lambda = 0$이면 모든 점을 지나는 보간, $\lambda \to \infty$이면 직선($m'' = 0$)이다. 놀랍게도 이 무한차원 문제의 해는 **모든 고유한 $x_i$에 매듭을 둔 자연 3차 스플라인**이다. (*증명 개요*: 임의의 $m$에 대해 같은 점에서 같은 값을 갖는 자연 3차 스플라인 $s$를 잡으면 첫 항은 같고, 부분적분으로 $\int m''^2 \ge \int s''^2$를 보일 수 있다.) 따라서 $m = \mathbf{N}\boldsymbol\theta$($\mathbf{N}$은 자연 스플라인 기저)로 두면

$$
\hat{\boldsymbol\theta} = (\mathbf{N}'\mathbf{N} + \lambda\boldsymbol\Omega)^{-1}\mathbf{N}'\mathbf{y}, \qquad \Omega_{jk} = \int N_j''N_k''
$$

로 **일반화 능형회귀**가 된다. 평활행렬 $\mathbf{S}_\lambda = \mathbf{N}(\mathbf{N}'\mathbf{N} + \lambda\boldsymbol\Omega)^{-1}\mathbf{N}'$은 고유값이 $1/(1 + \lambda d_k)$인 축소 행렬이다. 매끄러운(곡률이 작은) 성분은 거의 그대로 두고 거친 성분을 강하게 줄인다. $\lambda$는 GCV로 고르거나, 원하는 유효자유도 $\text{tr}(\mathbf{S}_\lambda)$로 지정한다.

```r title="회귀 스플라인과 평활 스플라인"
ss <- smooth.spline(x, y)                       # GCV(기본값 CV = FALSE)로 λ 선택
rs <- lm(y ~ ns(x, df = 10))
c(평활스플라인_df = ss$df, lambda = ss$lambda)
```

```text
평활스플라인_df          lambda 
      1.221e+01       1.108e-04
```

```r base title="mcycle: 급수, 회귀 스플라인, 평활 스플라인"
plot(x, y, pch = 16, col = "grey55", xlab = "충돌 후 시간 (ms)", ylab = "가속도 (g)")
ug <- (g - min(x)) / diff(range(x))
fc <- lm(y ~ 0 + cosb(u, Jhat))
lines(g, cosb(ug, Jhat) %*% coef(fc), lwd = 2, col = "darkgreen")
lines(g, predict(rs, data.frame(x = g)), lwd = 2, col = "steelblue")
lines(predict(ss, g), lwd = 2, col = "firebrick")
legend("bottomright", c(paste0("코사인 급수 (J = ", Jhat, ")"), "자연 스플라인 (df = 10)",
                        sprintf("평활 스플라인 (df = %.1f)", ss$df)),
       col = c("darkgreen", "steelblue", "firebrick"), lwd = 2, bty = "n")
```
![급수와 스플라인](./images/splines.png)

세 방법은 유효자유도가 비슷하면(급수 10개 항, 자연 스플라인 df 10, GCV로 고른 평활 스플라인 df 12.2) 거의 같은 곡선을 준다. 차이는 국소적인 곳에서 나타난다. 매듭을 분위수에 둔 자연 스플라인은 관측이 몰린 14ms 근처의 평평한 구간에서 작은 봉우리를 만들고, 전역 기저인 코사인 급수는 뒤쪽 끝에서 약하게 출렁인다. 어떤 방법을 쓰느냐보다 매끄러움 모수를 어떻게 고르느냐가 결과를 더 크게 좌우한다.

## 6. 다변량 비모수회귀

설명변수가 $d$개이면 커널 창이 $d$차원 공 모양이 되고, 창 안의 관측 수가 $nh^d$로 줄어 분산이 $1/(nh^d)$, 최적 수렴률이 $n^{-4/(4 + d)}$로 나빠진다. $d$가 커지면 고차원 공간이 텅 비어 국소 평균을 낼 이웃이 없다. 이것이 **차원의 저주**다.

대표적인 해법은 구조를 가정하는 것이다.

- **가법모형:** $m(\mathbf{x}) = \alpha + \sum_jm_j(x_j)$. 각 $m_j$는 1차원 평활이므로 수렴률이 1차원과 같다. **역적합**(backfitting)으로 추정한다. 다른 성분을 고정하고 부분잔차 $y - \alpha - \sum_{k \ne j}\hat m_k(x_k)$를 $x_j$에 평활하는 것을 수렴할 때까지 반복한다. [FWL 정리](/posts/reg-04-multiple-regression)의 비모수 판이다. GLM으로 확장한 것이 일반화가법모형(GAM)이다.
- **부분선형모형:** $m(\mathbf{x}, z) = \mathbf{x}'\boldsymbol\beta + g(z)$. 관심 변수는 선형으로, 통제 변수 하나는 비모수로 둔다.
- **단일지표모형, 사영추적회귀:** $m(\mathbf{x}) = g(\boldsymbol\beta'\mathbf{x})$처럼 저차원 사영 위에서 평활한다.

## 비교

| 방법 | 매끄러움 모수 | 추정 원리 | 장점 | 약점 |
|---|---|---|---|---|
| 비선형회귀 | (없음, 모형 고정) | 가우스-뉴턴 | 모수 해석, $n^{-1}$ 수렴 | 모형이 맞아야 함, 출발값 |
| 나다라야-왓슨 | 띠폭 $h$ | 국소 상수 | 단순 | 설계·경계 편향 |
| 국소선형 | 띠폭 $h$ | 국소 가중최소제곱 | 설계·경계 편향 없음 | 매 $x$마다 적합 |
| 급수추정 | 항의 수 $J$ | 전역 기저 최소제곱 | 계수별 추정 | 국소 변화에 약함 |
| 회귀 스플라인 | 매듭 수·위치 | 국소 기저 최소제곱 | 선형모형 도구 그대로 | 매듭 선택 |
| 평활 스플라인 | 벌점 $\lambda$ | 벌점 최소제곱 (일반화 능형) | 매듭 선택 불필요 | $n$이 크면 계산량 |

## 요약

- 비선형 최소제곱은 야코비안 $\mathbf{F}$를 설계행렬로 한 선형회귀를 반복하는 가우스-뉴턴으로 푼다. 추론은 $\sigma^2(\hat{\mathbf{F}}'\hat{\mathbf{F}})^{-1}$에 기댄 근사다. 선형화 변환은 출발값용이다.
- 비모수 추정량은 대부분 선형평활기 $\mathbf{Sy}$이고, 매끄러움 모수 하나가 편향($h^2m''$)과 분산($1/nh$)을 맞바꾼다. 최적 수렴률은 $n^{-4/5}$다.
- 국소선형은 나다라야-왓슨의 설계·경계 편향을 없앤다. 평활 스플라인의 해는 자료점에 매듭을 둔 자연 3차 스플라인이고, 계산은 일반화 능형회귀다.
- 다변량에서는 차원의 저주 때문에 가법모형 같은 구조를 가정한다.

## 참고자료

- 김충락·강근석, 『회귀분석』 2판, 교우사.
- KOCW, 부산대학교 김충락, 회귀분석(II) 2021-2.
- Bates, D. M., Watts, D. G. (1988). *Nonlinear Regression Analysis and Its Applications*. Wiley.
- Fan, J., Gijbels, I. (1996). *Local Polynomial Modelling and Its Applications*. Chapman & Hall.
- Wasserman, L. (2006). *All of Nonparametric Statistics*. Springer, 5장.
- Green, P. J., Silverman, B. W. (1994). *Nonparametric Regression and Generalized Linear Models*. Chapman & Hall.
