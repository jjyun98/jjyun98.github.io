---
title: '회귀분석 - 로버스트 회귀'
published: 2026-11-29
draft: false
description: '최소제곱이 이상점에 약한 이유(영향함수, 붕괴점), M추정의 정의와 추정방정식, 후버·투키 바이웨이트 함수와 정규분포에서의 효율, 반복재가중최소제곱(IRLS) 알고리즘의 유도, 척도 추정, 최소절대편차(LAD)와 분위수회귀, 붕괴점이 높은 LMS·LTS·MM 추정을 정리한다.'
series: '회귀분석'
seriesOrder: 10
tags: ['통계학', '회귀분석', 'R']
---

김충락·강근석 『회귀분석』 2판과 KOCW 회귀분석(II) 4주 범위다. [6편](/posts/reg-06-residuals-influence)에서 영향점을 찾는 법을 보았다. 찾아서 지우는 대신, 처음부터 이상점의 영향을 제한하는 추정 방법을 쓸 수도 있다. 최소제곱은 정규 오차에서 최선이지만, 오차의 꼬리가 두껍거나 이상점이 섞이면 효율이 급격히 떨어진다. 로버스트 회귀는 정규 오차에서 효율을 조금 내주고 그 대신 이런 상황에서 안정성을 얻는다. 예시는 이상점 연구의 고전인 `stackloss`다.

```r title="환경 설정"
options(digits = 4)
library(MASS)
d <- stackloss; X <- cbind(1, as.matrix(d[, 1:3])); y <- d$stack.loss; n <- nrow(X)
ols <- lm(stack.loss ~ ., data = d)
```

## 1. 최소제곱은 왜 약한가

### 1.1 영향함수

위치 모수의 경우로 보자. 표본평균은 $\sum(y_i - \mu) = 0$의 해다. 점 하나 $y_0$을 더하면 평균은 $(y_0 - \bar y)/(n + 1)$만큼 움직이고, 이것은 $y_0$에 대해 **유계가 아니다**. $y_0$을 무한히 멀리 두면 추정값도 무한히 움직인다. 추정량에 무한히 작은 오염을 더했을 때의 변화율을 **영향함수**라 한다. 최소제곱의 영향함수는 회귀에서 $\text{IF}(\mathbf{x}, y) \propto (\mathbf{X}'\mathbf{X}/n)^{-1}\mathbf{x}\,e$로 잔차 $e$와 설명변수 $\mathbf{x}$ 양쪽에서 유계가 아니다. [6편](/posts/reg-06-residuals-influence)의 삭제 공식 $\mathbf{b} - \mathbf{b}_{(i)} \propto (\mathbf{X}'\mathbf{X})^{-1}\mathbf{x}_ie_i$가 이것의 유한표본 판이다.

### 1.2 붕괴점

자료 중 몇 %를 임의의 값으로 바꾸면 추정값을 무한히 멀리 보낼 수 있는가를 **붕괴점**이라 한다. 표본평균과 최소제곱은 점 하나로 충분하므로 붕괴점이 $1/n \to 0$이다. 중앙값은 50%다. 회귀에서도 붕괴점이 높은 추정량을 원한다.

## 2. M추정

### 2.1 정의

잔차제곱 대신 덜 빠르게 커지는 함수 $\rho$를 최소화한다.

$$
\hat{\boldsymbol\beta} = \arg\min_{\boldsymbol\beta}\sum_i\rho\left(\frac{y_i - \mathbf{x}_i'\boldsymbol\beta}{\hat\sigma}\right)
$$

$\psi = \rho'$으로 두고 미분하면 **추정방정식**

$$
\sum_i\psi\left(\frac{e_i}{\hat\sigma}\right)\mathbf{x}_i = \mathbf{0}
$$

을 얻는다. $\rho(u) = u^2/2$이면 $\psi(u) = u$로 정규방정식이고, $\rho(u) = -\log f(u)$이면 MLE다. 그래서 "M"(maximum-likelihood type)이다. $\hat\sigma$로 나누는 것은 추정량이 반응의 척도에 따라 달라지지 않게 하기 위해서다.

### 2.2 대표적인 $\psi$

| 이름 | $\rho(u)$ | $\psi(u)$ | 가중치 $w(u) = \psi(u)/u$ | 정규 효율 95% 상수 |
|---|---|---|---|---|
| 최소제곱 | $u^2/2$ | $u$ | 1 | |
| 후버 | $\lvert u\rvert \le k$: $u^2/2$, 밖: $k\lvert u\rvert - k^2/2$ | $\max(-k, \min(k, u))$ | $\min(1, k/\lvert u\rvert)$ | $k = 1.345$ |
| 투키 바이웨이트 | $\lvert u\rvert \le c$: $\frac{c^2}{6}[1 - (1 - (u/c)^2)^3]$, 밖: $c^2/6$ | $u[1 - (u/c)^2]^2 I(\lvert u\rvert \le c)$ | $[1 - (u/c)^2]^2_+$ | $c = 4.685$ |
| LAD | $\lvert u\rvert$ | $\text{sign}(u)$ | $1/\lvert u\rvert$ | (64%) |

- **후버**는 작은 잔차는 최소제곱처럼, 큰 잔차는 절대편차처럼 다룬다. $\psi$가 유계라 큰 잔차의 영향이 $k$로 잘린다. $\rho$가 볼록이라 해가 유일하다.
- **투키 바이웨이트**는 $\psi$가 다시 0으로 돌아오는(**재하강**) 함수다. $c$보다 큰 잔차는 가중치가 0이 되어 완전히 무시된다. $\rho$가 볼록이 아니어서 국소해가 있을 수 있으므로 좋은 출발점이 필요하다.

**정규 효율.** M추정량은 점근적으로 $\sqrt n(\hat{\boldsymbol\beta} - \boldsymbol\beta) \to N(\mathbf{0}, \sigma^2\frac{E\psi^2}{(E\psi')^2}\boldsymbol\Sigma_x^{-1})$을 따른다. 정규 오차에서 최소제곱은 $E\psi^2/(E\psi')^2 = 1$이므로, 효율은 $(E\psi')^2/E\psi^2$이다. 후버의 $k = 1.345$, 바이웨이트의 $c = 4.685$는 이 값이 0.95가 되게 고른 상수다. 정규 오차에서 5%만 손해 보고 두꺼운 꼬리에서는 크게 이득을 본다.

### 2.3 반복재가중최소제곱

추정방정식을 $w_i = \psi(u_i)/u_i$로 쓰면

$$
\sum_iw_i(y_i - \mathbf{x}_i'\boldsymbol\beta)\mathbf{x}_i = \mathbf{0}
$$

으로, **가중치가 고정되어 있다면** [9편](/posts/reg-09-boxcox-wls)의 가중최소제곱의 정규방정식이다. 가중치가 $\boldsymbol\beta$에 의존하므로 다음을 반복한다(IRLS).

1. 초기값 $\hat{\boldsymbol\beta}^{(0)}$(OLS나 LAD, 재하강 $\psi$면 LTS 같은 로버스트 출발점).
2. 잔차 $e_i$와 척도 $\hat\sigma = \text{MAD}(e)/0.6745$를 구한다. $\text{MAD} = \text{median}|e_i - \text{median}(e)|$이고, 0.6745로 나누면 정규분포에서 $\sigma$의 일치추정이 된다.
3. $u_i = e_i/\hat\sigma$, $w_i = \psi(u_i)/u_i$.
4. $\hat{\boldsymbol\beta}^{(t+1)} = (\mathbf{X}'\mathbf{WX})^{-1}\mathbf{X}'\mathbf{Wy}$.
5. 수렴할 때까지 2~4를 반복.

$\rho$가 볼록이면 각 단계에서 목적함수가 줄어들어 수렴한다. 최종 가중치 $w_i$는 각 관측값을 얼마나 믿었는지를 보여 주는 진단 도구가 된다.

```r title="후버 M추정을 IRLS로 직접 구현하고 MASS::rlm과 비교"
huber_w <- function(u, k = 1.345) pmin(1, k / abs(u))
b <- coef(ols)
for (it in 1:50) {
  e <- drop(y - X %*% b); s <- median(abs(e - median(e))) / 0.6745
  w <- huber_w(e / s)
  b_new <- drop(solve(t(X) %*% (w * X), t(X) %*% (w * y)))
  if (max(abs(b_new - b)) < 1e-8) break
  b <- b_new
}
hub <- rlm(stack.loss ~ ., data = d, psi = psi.huber, k = 1.345, scale.est = "MAD")
cbind(IRLS = b_new, rlm = coef(hub), OLS = coef(ols))
c(반복수 = it)
```

```text
               IRLS      rlm      OLS
           -41.0512 -41.0265 -39.9197
Air.Flow     0.8267   0.8294   0.7156
Water.Temp   0.9385   0.9261   1.2953
Acid.Conc.  -0.1286  -0.1278  -0.1521
반복수 
    15
```

## 3. 최소절대편차와 분위수회귀

$\rho(u) = |u|$인 **최소절대편차(LAD)** 회귀는 조건부 **중앙값**을 추정한다. 척도 $\hat\sigma$가 필요 없고 선형계획법으로 정확히 풀린다. 이를 일반화한 **분위수회귀**는

$$
\hat{\boldsymbol\beta}(\tau) = \arg\min\sum_i\rho_\tau(y_i - \mathbf{x}_i'\boldsymbol\beta), \qquad \rho_\tau(u) = u[\tau - I(u < 0)]
$$

로 조건부 $\tau$분위수를 추정한다. 양의 잔차에 $\tau$, 음의 잔차에 $1 - \tau$의 기울기를 주는 비대칭 절댓값이다. $\tau = 0.5$이면 LAD다. 분위수마다 기울기가 다르면 이분산이나 비대칭 분포의 신호다.

LAD는 반응 방향의 이상점에는 강하지만, 설명변수 방향의 이상점(지렛점)에는 최소제곱만큼 약하다. 붕괴점이 여전히 $1/n$이다. 이것은 후버 M추정도 마찬가지다. M추정은 **잔차**만 누르고 **지렛값**은 누르지 않는다.

```r title="LAD: IRLS 근사 (가중치 1/|e|)"
b <- coef(ols)
for (it in 1:200) {
  e <- drop(y - X %*% b); w <- 1 / pmax(abs(e), 1e-6)
  b_new <- drop(solve(t(X) %*% (w * X), t(X) %*% (w * y)))
  if (max(abs(b_new - b)) < 1e-9) break
  b <- b_new
}
lad <- b_new
c(sum_abs_LAD = sum(abs(y - X %*% lad)), sum_abs_OLS = sum(abs(resid(ols))))
lad
```

```text
sum_abs_LAD sum_abs_OLS 
      42.08       49.70 
             Air.Flow Water.Temp Acid.Conc. 
 -39.68986    0.83188    0.57391   -0.06087
```

## 4. 붕괴점이 높은 추정

### 4.1 LMS와 LTS

- **최소중앙제곱(LMS):** $\arg\min\ \text{median}_i\ e_i^2$.
- **최소절사제곱(LTS):** $\arg\min\sum_{i=1}^{h}e_{(i)}^2$. 크기순으로 작은 $h$개 잔차제곱만 더한다. $h \approx (n + p + 1)/2$이면 붕괴점이 약 50%다.

절반 가까이 오염되어도 나머지 "좋은" 점들에 맞는 회귀를 찾는다. 대신 정규 효율이 매우 낮고(LTS 약 7%) 목적함수가 볼록이 아니어서 계산은 많은 부분집합을 무작위로 뽑아 탐색한다. 결과도 실행마다 조금 다를 수 있다.

### 4.2 MM추정

높은 붕괴점과 높은 효율을 함께 얻는 방법이다.

1. 붕괴점이 높은 S추정(또는 LTS)으로 초기값과 척도 $\hat\sigma$를 얻는다.
2. $\hat\sigma$를 고정한 채 재하강 $\psi$(바이웨이트, $c = 4.685$)로 M추정을 한다.

1단계가 붕괴점(50%)을, 2단계가 정규 효율(95%)을 책임진다. R의 `rlm(..., method = "MM")`이 이것이다. 현재 로버스트 회귀의 표준적인 선택이다.

```r title="여러 추정량 비교"
set.seed(1)
lts <- lqs(stack.loss ~ ., data = d, method = "lts")
bis <- rlm(stack.loss ~ ., data = d, psi = psi.bisquare)
mm <- rlm(stack.loss ~ ., data = d, method = "MM")
round(cbind(OLS = coef(ols), 후버 = coef(hub), LAD = lad, 바이웨이트 = coef(bis), LTS = coef(lts), MM = coef(mm)), 3)
```

```text
                OLS    후버     LAD 바이웨이트     LTS      MM
(Intercept) -39.920 -41.027 -39.690    -42.285 -34.292 -41.523
Air.Flow      0.716   0.829   0.832      0.928   0.714   0.939
Water.Temp    1.295   0.926   0.574      0.651   0.357   0.579
Acid.Conc.   -0.152  -0.128  -0.061     -0.112   0.000  -0.113
```

```r title="MM추정의 최종 가중치: 어떤 관측값을 깎았나"
w_mm <- setNames(mm$w, seq_len(n)); round(sort(w_mm)[1:6], 3)
# LTS 적합에서 표준화한 잔차가 큰 점
r_lts <- setNames(resid(lts) / lts$scale[1], seq_len(n)); round(r_lts[abs(r_lts) > 2.5], 2)
```

```text
   21     4     3    13     1     2 
0.000 0.121 0.675 0.775 0.812 0.873 
    1     2     3     4    13    21 
10.69  5.07  9.89 10.61 -2.89 -8.83
```

```r base w=10 h=3.6 title="OLS 잔차와 MM 잔차, MM 가중치"
par(mfrow = c(1, 2), mar = c(4.5, 4.5, 2.5, 1))
plot(resid(ols), resid(mm), pch = 16, col = "grey40", xlab = "OLS 잔차", ylab = "MM 잔차", main = "잔차 비교")
abline(0, 1, lty = 2); text(resid(ols), resid(mm), seq_len(n), pos = 4, cex = 0.7)
plot(mm$w, type = "h", lwd = 3, xlab = "관측 번호", ylab = "MM 가중치", main = "최종 가중치", ylim = c(0, 1))
```
![로버스트 잔차와 가중치](./images/robust-weights.png)

로버스트 추정량은 모두 공기 흐름의 계수를 키우고(0.72 → 0.83~0.94), 냉각수 온도의 계수를 줄인다(1.30 → 0.36~0.93). MM추정은 21번 관측값을 완전히 버리고(가중치 0) 4번을 크게 깎는다(0.12). 붕괴점이 가장 높은 LTS는 더 나아가, 1~4번과 21번 관측값의 잔차가 척도의 5~11배에 이른다. 이 점들은 공장 가동 초기·말기의 비정상 상태로 알려져 있다. 최소제곱은 이 점들에 끌려가 잔차가 고르게 퍼지므로, [6편](/posts/reg-06-residuals-influence)의 진단에서는 21번 하나만 두드러졌다(가면 효과). 같은 로버스트 방법이라도 붕괴점과 출발점에 따라 얼마나 많은 점을 이상점으로 보는지가 다르다. MM은 LTS의 해에서 출발하지만, 효율을 위해 바이웨이트 단계에서 1~3번 점을 다시 받아들였다.

## 비교

| 추정량 | 잔차 방향 이상점 | 지렛점 | 붕괴점 | 정규 효율 | 계산 |
|---|---|---|---|---|---|
| 최소제곱 | 약함 | 약함 | $1/n$ | 100% | 닫힌 식 |
| 후버 M | 강함 | 약함 | $1/n$ | 95% | IRLS, 유일해 |
| LAD | 강함 | 약함 | $1/n$ | 64% | 선형계획 |
| 바이웨이트 M | 강함 | 약함 | 출발점에 의존 | 95% | IRLS, 국소해 |
| LTS | 강함 | 강함 | 약 50% | 약 7% | 부분집합 탐색 |
| MM | 강함 | 강함 | 50% | 95% | LTS/S + 바이웨이트 |

## 요약

- 최소제곱은 영향함수가 유계가 아니고 붕괴점이 0이다.
- M추정은 $\sum\psi(e_i/\hat\sigma)\mathbf{x}_i = \mathbf{0}$을 풀며, 가중치 $w = \psi(u)/u$로 쓰면 IRLS가 된다. 후버와 바이웨이트는 정규 효율 95%가 되게 상수를 고른다.
- M추정과 LAD는 지렛점에 약하다. 붕괴점이 높은 LTS로 출발하는 MM추정이 붕괴점과 효율을 함께 얻는다.
- 로버스트 적합의 가중치와 잔차는 가면 효과에 가려진 이상점을 드러내는 진단 도구다.

## 참고자료

- 김충락·강근석, 『회귀분석』 2판, 교우사.
- KOCW, 부산대학교 김충락, 회귀분석(II) 2021-2.
- Huber, P. J., Ronchetti, E. M. (2009). *Robust Statistics*, 2nd ed., Wiley.
- Rousseeuw, P. J., Leroy, A. M. (1987). *Robust Regression and Outlier Detection*. Wiley.
- Yohai, V. J. (1987). High breakdown-point and high efficiency robust estimates for regression. *Annals of Statistics*, 15, 642–656.
- Koenker, R., Bassett, G. (1978). Regression quantiles. *Econometrica*, 46, 33–50.
