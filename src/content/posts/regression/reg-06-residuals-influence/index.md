---
title: '회귀분석 - 잔차와 영향력 측도'
published: 2026-11-20
draft: false
description: '지렛값의 성질, 내적·외적 스튜던트화 잔차와 그 분포, 관측값 하나를 지웠을 때의 회귀계수와 오차분산 공식(삭제 공식)의 증명, 평균이동 이상점 모형과 본페로니 이상점 검정, PRESS, 쿡의 거리·DFFITS·DFBETAS·COVRATIO의 정의와 해석을 정리한다.'
series: '회귀분석'
seriesOrder: 6
tags: ['통계학', '회귀분석', 'R']
---

김충락·강근석 『회귀분석』 2판과 KOCW 회귀분석(I) 12~14주 범위다. 최소제곱은 모든 점에 같은 가중치를 주는 것처럼 보이지만, 실제로는 소수의 점이 적합 결과를 좌우할 수 있다. 이 글은 (1) 설명변수 공간에서 튀는 점(**지렛점**), (2) 반응이 모형에서 크게 벗어난 점(**이상점**), (3) 지우면 결과가 크게 바뀌는 점(**영향점**)을 구분하고 각각을 재는 양을 유도한다. 핵심 도구는 관측값 하나를 지운 적합을 다시 하지 않고 계산하는 **삭제 공식**이다. 예시는 [4편](/posts/reg-04-multiple-regression)의 `stackloss` 자료다.

```r title="환경 설정"
options(digits = 4)
d <- stackloss; fit <- lm(stack.loss ~ ., data = d)
X <- model.matrix(fit); y <- d$stack.loss; n <- nrow(X); p <- ncol(X)
e <- resid(fit); h <- hatvalues(fit); s <- summary(fit)$sigma
```

## 1. 지렛값

$\hat{\mathbf{y}} = \mathbf{Hy}$에서 $\hat y_i = \sum_j h_{ij}y_j$이므로 $h_{ii} = \partial\hat y_i/\partial y_i$는 $y_i$가 자기 적합값을 얼마나 끌어당기는지를 잰다. 이것을 **지렛값**이라 한다. 성질은 다음과 같다.

1. $h_{ii} = \mathbf{x}_i'(\mathbf{X}'\mathbf{X})^{-1}\mathbf{x}_i$로 $y$와 무관하다. 설명변수만으로 정해진다.
2. $\sum h_{ii} = \text{tr}(\mathbf{H}) = p$. 평균은 $p/n$이다.
3. $1/n \le h_{ii} \le 1$(절편이 있을 때). $\mathbf{H}$가 멱등이므로 $h_{ii} = \sum_j h_{ij}^2 = h_{ii}^2 + \sum_{j \ne i}h_{ij}^2 \ge h_{ii}^2$에서 $h_{ii} \le 1$이다. 하한은 $\mathbf{H} - \mathbf{J}/n$이 양반정치이기 때문이다.
4. $h_{ii} = \frac1n + (\mathbf{x}_i^* - \bar{\mathbf{x}}^*)'(\mathbf{X}_c'\mathbf{X}_c)^{-1}(\mathbf{x}_i^* - \bar{\mathbf{x}}^*)$. 여기서 $\mathbf{x}^*$는 절편을 뺀 설명변수다. 즉 지렛값은 설명변수의 중심에서 잰 **마할라노비스 거리**다.
5. $h_{ii} = 1$이면 $\hat y_i = y_i$로 적합선이 그 점을 반드시 지나고, $e_i = 0$이다.

흔히 $h_{ii} > 2p/n$을 높은 지렛값의 기준으로 쓴다. 지렛값이 크다는 것 자체는 문제가 아니다. 그 점이 나머지와 같은 관계를 따르면 오히려 기울기를 정확하게 해 준다. 문제는 지렛값이 큰 점이 이상점이기도 할 때다.

![세 가지 경우의 산점도. 지렛값만 큰 점은 기존 직선 위에 있어 적합선이 거의 그대로이고, 잔차만 큰 점은 적합선을 조금 평행이동시키며, 지렛값과 잔차가 모두 큰 점은 적합선의 기울기를 크게 바꾼다](./figures/fig-reg-leverage-outlier.svg)

세 경우를 비교하면 영향력은 잔차와 지렛값이 **함께** 클 때 생긴다. 잔차만 크거나 지렛값만 큰 점은 적합선을 크게 바꾸지 못한다. 5절의 쿡의 거리가 두 양의 곱으로 분해되는 것이 이 그림의 식 표현이다.

## 2. 스튜던트화 잔차

[3편](/posts/reg-03-residual-analysis)에서 $\text{Var}(e_i) = \sigma^2(1 - h_{ii})$이었다. 지렛값이 큰 점은 잔차가 작게 나오므로, 잔차 크기만 보면 정작 영향이 큰 점을 놓친다.

**내적 스튜던트화(표준화) 잔차.** $r_i = e_i/(s\sqrt{1 - h_{ii}})$. 분자의 $e_i$와 분모의 $s$가 독립이 아니어서 $t$분포를 따르지 않는다. 정확한 분포는 $r_i^2/(n - p)$이 베타분포 $\text{Beta}(1/2, (n - p - 1)/2)$를 따르며, $|r_i| \le \sqrt{n - p}$로 유계다.

**외적 스튜던트화(삭제) 잔차.** $i$번째 관측값을 뺀 적합의 오차분산 추정값 $s_{(i)}$를 쓴다.

$$
t_i = \frac{e_i}{s_{(i)}\sqrt{1 - h_{ii}}} \sim t(n - p - 1)
$$

분모의 $s_{(i)}$가 $y_i$를 쓰지 않으므로 분자와 독립이고, 정확히 $t$분포를 따른다(4절). 두 잔차의 관계는

$$
t_i = r_i\sqrt{\frac{n - p - 1}{n - p - r_i^2}}
$$

이다. $|r_i|$가 커질수록 $t_i$는 더 빠르게 커져, 이상점이 자기 자신 때문에 $s$를 부풀려 숨는 효과를 없앤다. R에서는 `rstandard()`가 $r_i$, `rstudent()`가 $t_i$다.

## 3. 삭제 공식

$i$번째 관측값을 지운 자료의 설계행렬을 $\mathbf{X}_{(i)}$라 하면 $\mathbf{X}_{(i)}'\mathbf{X}_{(i)} = \mathbf{X}'\mathbf{X} - \mathbf{x}_i\mathbf{x}_i'$이다. [1편](/posts/reg-01-matrix-distribution)의 셔먼-모리슨 공식으로

$$
(\mathbf{X}_{(i)}'\mathbf{X}_{(i)})^{-1} = (\mathbf{X}'\mathbf{X})^{-1} + \frac{(\mathbf{X}'\mathbf{X})^{-1}\mathbf{x}_i\mathbf{x}_i'(\mathbf{X}'\mathbf{X})^{-1}}{1 - h_{ii}}
$$

이다. 이것을 $\mathbf{b}_{(i)} = (\mathbf{X}_{(i)}'\mathbf{X}_{(i)})^{-1}(\mathbf{X}'\mathbf{y} - \mathbf{x}_iy_i)$에 넣고 정리하면

$$
\boxed{\ \mathbf{b} - \mathbf{b}_{(i)} = \frac{(\mathbf{X}'\mathbf{X})^{-1}\mathbf{x}_ie_i}{1 - h_{ii}}\ }
$$

이다. *유도.* $\mathbf{A} = (\mathbf{X}'\mathbf{X})^{-1}$로 두면

$$
\mathbf{b}_{(i)} = \left(\mathbf{A} + \frac{\mathbf{Ax}_i\mathbf{x}_i'\mathbf{A}}{1 - h_{ii}}\right)(\mathbf{X}'\mathbf{y} - \mathbf{x}_iy_i)
= \mathbf{b} - \mathbf{Ax}_iy_i + \frac{\mathbf{Ax}_i\hat y_i - \mathbf{Ax}_ih_{ii}y_i}{1 - h_{ii}}
$$

이고($\mathbf{x}_i'\mathbf{AX}'\mathbf{y} = \hat y_i$, $\mathbf{x}_i'\mathbf{Ax}_i = h_{ii}$), 마지막 두 항을 묶으면 $\mathbf{Ax}_i[-y_i(1 - h_{ii}) + \hat y_i - h_{ii}y_i]/(1 - h_{ii}) = -\mathbf{Ax}_ie_i/(1 - h_{ii})$이다. $\square$

계수의 변화는 잔차 $e_i$와 지렛값 $h_{ii}$가 **함께** 클 때 크다. 같은 방법으로 다음을 얻는다.

- **삭제 잔차(예측 잔차):** $e_{(i)} = y_i - \mathbf{x}_i'\mathbf{b}_{(i)} = \dfrac{e_i}{1 - h_{ii}}$.
- **삭제 오차분산:** $(n - p - 1)s_{(i)}^2 = (n - p)s^2 - \dfrac{e_i^2}{1 - h_{ii}}$.

두 번째 식은 $\text{SSE}_{(i)} = \text{SSE} - e_{(i)}^2(1 - h_{ii})$에서 나온다. 이 식에 $r_i$를 넣으면 2절의 $t_i$와 $r_i$의 관계가 나온다.

**PRESS.** 삭제 잔차의 제곱합 $\text{PRESS} = \sum e_i^2/(1 - h_{ii})^2$은 단일관측 제외 교차검증(LOOCV)의 예측오차 합이다. 적합을 $n$번 다시 하지 않고 한 번의 적합으로 계산된다([재표집 글](/posts/dm-resampling)).

```r title="삭제 공식 확인: 21번째 관측값"
i <- 21
fit_i <- lm(stack.loss ~ ., data = d[-i, ])
A <- solve(crossprod(X))
rbind(공식 = drop(A %*% X[i, ] * e[i] / (1 - h[i])), 재적합 = coef(fit) - coef(fit_i))
c(s_i_공식 = sqrt(((n - p) * s^2 - e[i]^2 / (1 - h[i])) / (n - p - 1)), s_i_재적합 = summary(fit_i)$sigma)
c(PRESS = sum((e / (1 - h))^2), SSE = sum(e^2))
```

```text
       (Intercept) Air.Flow Water.Temp Acid.Conc.
공식         3.784  -0.1735     0.4787   -0.04498
재적합       3.784  -0.1735     0.4787   -0.04498
s_i_공식.21  s_i_재적합 
      2.569       2.569 
PRESS   SSE 
291.9 178.8
```

## 4. 이상점 검정

**평균이동 이상점 모형.** $i$번째 관측값만 평균이 $\delta$만큼 이동했다고 둔다.

$$
\mathbf{y} = \mathbf{X}\boldsymbol\beta + \mathbf{u}_i\delta + \boldsymbol\varepsilon, \qquad \mathbf{u}_i = (0, \dots, 0, 1, 0, \dots, 0)'
$$

$H_0: \delta = 0$의 $t$통계량은 정확히 외적 스튜던트화 잔차 $t_i$다. 가변수 $\mathbf{u}_i$를 넣으면 $i$번째 관측값은 자기 모수 $\delta$로 완벽히 적합되므로 나머지 계수는 $\mathbf{b}_{(i)}$가 되고, $\hat\delta = y_i - \mathbf{x}_i'\mathbf{b}_{(i)} = e_{(i)}$이며 오차분산 추정값은 $s_{(i)}^2$이다. [FWL 정리](/posts/reg-04-multiple-regression)로 $\text{Var}(\hat\delta) = \sigma^2/[\mathbf{u}_i'(\mathbf{I} - \mathbf{H})\mathbf{u}_i] = \sigma^2/(1 - h_{ii})$이므로 $t = e_{(i)}\sqrt{1 - h_{ii}}/s_{(i)} = t_i$이다. 그래서 $t_i \sim t(n - p - 1)$이 정확하다.

**본페로니 보정.** 어느 점이 이상점인지 미리 모르고 $n$개 중 가장 큰 $|t_i|$를 보는 것이므로, 유의수준 $\alpha$에서 $|t_i| > t_{\alpha/(2n)}(n - p - 1)$일 때만 이상점이라 판정한다. 보정 없이 $|t_i| > 2$를 쓰면 이상점이 없어도 약 5%의 점이 걸린다.

```r title="스튜던트화 잔차와 본페로니 이상점 검정"
r <- rstandard(fit); ti <- rstudent(fit)
chk <- r * sqrt((n - p - 1) / (n - p - r^2))
tab <- cbind(h = h, r = r, t = ti, 관계식 = chk, p_본페로니 = pmin(1, n * 2 * pt(-abs(ti), n - p - 1)))
round(tab[order(-abs(ti))[1:4], ], 4)
c(지렛값기준_2p_n = 2 * p / n, 본페로니임계값 = qt(1 - 0.05 / (2 * n), n - p - 1))
```

```text
        h      r      t 관계식 p_본페로니
21 0.2845 -2.638 -3.330 -3.330      0.089
4  0.1285  1.882  2.052  2.052      1.000
3  0.1746  1.546  1.618  1.618      1.000
1  0.3016  1.193  1.210  1.210      1.000
지렛값기준_2p_n  본페로니임계값 
          0.381           3.604
```

21번째 관측값은 $|t_{21}| = 3.33$으로 가장 크지만 본페로니 임계값 3.60에 못 미쳐, 보정한 $p$값이 0.089다. 5% 수준에서 이상점으로 판정되지 않는다. $|t_i| > 2$만 보면 4번 관측값도 걸리지만, 21개 중 하나쯤은 우연히 넘을 수 있는 크기다. 지렛값이 큰 점은 17번 관측값($h = 0.41 > 2p/n = 0.38$)으로, 잔차는 작다.

## 5. 영향력 측도

### 5.1 쿡의 거리

$i$번째 관측값을 지웠을 때 계수 벡터 전체가 움직인 거리를 [4편](/posts/reg-04-multiple-regression) 신뢰타원의 척도로 잰다.

$$
D_i = \frac{(\mathbf{b} - \mathbf{b}_{(i)})'\mathbf{X}'\mathbf{X}(\mathbf{b} - \mathbf{b}_{(i)})}{p\,s^2} = \frac{\lVert\hat{\mathbf{y}} - \hat{\mathbf{y}}_{(i)}\rVert^2}{p\,s^2}
$$

삭제 공식을 넣으면

$$
D_i = \frac{r_i^2}{p}\cdot\frac{h_{ii}}{1 - h_{ii}}
$$

로 **잔차의 크기 × 지렛값의 크기**로 분해된다. $D_i$를 $F(p, n - p)$의 분위수와 비교해 "$\mathbf{b}_{(i)}$가 $\mathbf{b}$의 몇 % 신뢰타원 경계에 있는가"로 읽는다. $D_i > F_{0.5}(p, n - p) \approx 1$이면 지웠을 때 추정값이 50% 신뢰영역 밖으로 나가는 것이므로 영향이 크다. 실무에서는 $4/n$ 같은 더 낮은 기준도 쓴다.

### 5.2 DFFITS

자기 적합값의 변화를 그 표준오차로 나눈다.

$$
\text{DFFITS}_i = \frac{\hat y_i - \hat y_{i(i)}}{s_{(i)}\sqrt{h_{ii}}} = t_i\sqrt{\frac{h_{ii}}{1 - h_{ii}}}
$$

$|\text{DFFITS}_i| > 2\sqrt{p/n}$을 기준으로 쓴다. 쿡의 거리와 거의 같은 정보이지만 $s$ 대신 $s_{(i)}$를 써서 이상점에 더 민감하다.

### 5.3 DFBETAS

계수 하나씩의 변화를 본다.

$$
\text{DFBETAS}_{j,i} = \frac{b_j - b_{j(i)}}{s_{(i)}\sqrt{c_{jj}}}
$$

$|\text{DFBETAS}| > 2/\sqrt n$이 기준이다. 쿡의 거리가 "전체 적합이 바뀌는가"라면 DFBETAS는 "**어떤 계수가** 바뀌는가"를 말해 준다.

### 5.4 COVRATIO

추정의 정밀도(공분산행렬의 행렬식)가 어떻게 바뀌는가를 본다.

$$
\text{COVRATIO}_i = \frac{\det[s_{(i)}^2(\mathbf{X}_{(i)}'\mathbf{X}_{(i)})^{-1}]}{\det[s^2(\mathbf{X}'\mathbf{X})^{-1}]} = \left(\frac{s_{(i)}^2}{s^2}\right)^p\frac{1}{1 - h_{ii}}
$$

1보다 크면 그 점이 정밀도를 높이고(지우면 손해), 작으면 낮춘다(이상점). $|\text{COVRATIO}_i - 1| > 3p/n$이 기준이다.

```r title="영향력 측도를 공식으로 계산하고 R 함수와 비교"
D <- r^2 / p * h / (1 - h)
dffits_ <- ti * sqrt(h / (1 - h))
si <- sqrt(((n - p) * s^2 - e^2 / (1 - h)) / (n - p - 1))
covr <- (si^2 / s^2)^p / (1 - h)
c(쿡 = all.equal(unname(D), unname(cooks.distance(fit))),
  DFFITS = all.equal(unname(dffits_), unname(dffits(fit))),
  COVRATIO = all.equal(unname(covr), unname(covratio(fit))))
im <- cbind(h = h, 쿡 = D, DFFITS = dffits_, COVRATIO = covr, round(dfbetas(fit), 3))
round(im[order(-D)[1:5], ], 3)
c(DFFITS기준 = 2 * sqrt(p / n), DFBETAS기준 = 2 / sqrt(n), COVRATIO기준 = 3 * p / n)
```

```text
      쿡   DFFITS COVRATIO 
    TRUE     TRUE     TRUE 
       h    쿡 DFFITS COVRATIO (Intercept) Air.Flow Water.Temp Acid.Conc.
21 0.285 0.692 -2.100    0.217       0.402   -1.624      1.642     -0.363
1  0.302 0.154  0.795    1.286      -0.085    0.400      0.103     -0.210
4  0.129 0.131  0.788    0.574      -0.122   -0.415      0.619      0.027
3  0.175 0.126  0.744    0.842      -0.188    0.390     -0.005     -0.047
17 0.412 0.065 -0.502    1.983      -0.462    0.020     -0.063      0.423
  DFFITS기준  DFBETAS기준 COVRATIO기준 
      0.8729       0.4364       0.5714
```

```r base w=10 h=3.6 title="지렛값-잔차 그림과 쿡의 거리"
par(mfrow = c(1, 2), mar = c(4.5, 4.5, 2.5, 1))
plot(h, ti, pch = 16, col = "grey40", xlab = "지렛값", ylab = "외적 스튜던트화 잔차",
     main = "지렛값 대 잔차", cex = 1 + 3 * D)
abline(v = 2 * p / n, h = c(-2, 2), lty = 2)
text(h, ti, seq_len(n), pos = 4, cex = 0.7)
plot(D, type = "h", lwd = 2, xlab = "관측 번호", ylab = "쿡의 거리", main = "쿡의 거리")
abline(h = 4 / n, lty = 2)
```
![영향력 진단 그림](./images/influence.png)

쿡의 거리가 가장 큰 점은 21번째 관측값($D = 0.69$)으로, 잔차가 크고 지렛값도 평균($p/n = 0.19$)보다 크다. DFFITS도 $-2.10$으로 기준 0.87을 넘고, DFBETAS를 보면 주로 공기 흐름(−1.62)과 냉각수 온도(1.64)의 계수를 움직인다. COVRATIO가 0.22로 작아 이 점이 정밀도를 크게 떨어뜨린다. 반대로 17번 관측값은 지렛값이 크지만 잔차가 작아 쿡의 거리가 0.065에 그치고, COVRATIO가 1.98로 오히려 정밀도를 높인다. 지렛값이 큰 점이 모두 나쁜 것은 아니라는 1절의 말이 이것이다. 1~4번과 21번 관측값은 `stackloss` 연구 문헌에서 이상점으로 자주 거론되는 점들이다. 이들을 어떻게 다룰지는 [10편](/posts/reg-10-robust)의 로버스트 회귀와 함께 다시 본다.

## 6. 진단 결과를 어떻게 쓸 것인가

영향점을 찾았다고 지우는 것이 답은 아니다.

1. **자료 오류인지 확인한다.** 입력 실수, 측정 장비 오류라면 고치거나 뺀다.
2. **모형이 틀렸는지 본다.** 영향점이 변환이나 빠진 변수, 곡선 항으로 설명되는 경우가 많다.
3. **결론이 바뀌는지 본다.** 영향점을 넣고 뺀 두 분석을 모두 보고한다.
4. **로버스트 방법을 쓴다.** 점을 지우는 대신 가중치를 줄인다.

한 번에 하나씩 지우는 진단은 **가면 효과**에 약하다. 비슷한 이상점 두 개가 서로를 가려 주면, 하나를 지워도 다른 하나가 적합선을 붙잡아 둘 다 영향이 작아 보인다. 여러 점을 함께 지우는 진단이나 붕괴점이 높은 로버스트 추정(LTS)이 필요한 이유다.

## 비교

| 측도 | 식 | 재는 것 | 흔한 기준 |
|---|---|---|---|
| 지렛값 $h_{ii}$ | $\mathbf{x}_i'(\mathbf{X}'\mathbf{X})^{-1}\mathbf{x}_i$ | 설명변수 공간에서 튀는 정도 | $> 2p/n$ |
| 표준화 잔차 $r_i$ | $e_i/(s\sqrt{1 - h_{ii}})$ | 반응의 이탈 | $\lvert r_i\rvert > 2$ |
| 외적 스튜던트화 잔차 $t_i$ | $e_i/(s_{(i)}\sqrt{1 - h_{ii}})$ | 반응의 이탈 (정확한 $t$) | 본페로니 $t_{\alpha/2n}$ |
| 쿡의 거리 $D_i$ | $\frac{r_i^2}{p}\frac{h_{ii}}{1 - h_{ii}}$ | 적합 전체의 변화 | $> 1$ 또는 $> 4/n$ |
| DFFITS | $t_i\sqrt{h_{ii}/(1 - h_{ii})}$ | 자기 적합값의 변화 | $> 2\sqrt{p/n}$ |
| DFBETAS | $(b_j - b_{j(i)})/(s_{(i)}\sqrt{c_{jj}})$ | 계수 하나의 변화 | $> 2/\sqrt n$ |
| COVRATIO | $(s_{(i)}^2/s^2)^p/(1 - h_{ii})$ | 추정 정밀도의 변화 | $\lvert\cdot - 1\rvert > 3p/n$ |

## 정리

- 지렛값은 설명변수만의 함수이고, 합이 $p$, 범위가 $[1/n, 1]$인 마할라노비스 거리다.
- 삭제 공식 $\mathbf{b} - \mathbf{b}_{(i)} = (\mathbf{X}'\mathbf{X})^{-1}\mathbf{x}_ie_i/(1 - h_{ii})$로 모든 삭제 진단을 한 번의 적합에서 계산한다.
- 외적 스튜던트화 잔차는 평균이동 이상점 모형의 $t$통계량이고 정확히 $t(n - p - 1)$을 따른다. 여러 점을 볼 때는 본페로니로 보정한다.
- 영향력 = 잔차 × 지렛값. 쿡의 거리는 전체, DFBETAS는 계수별, COVRATIO는 정밀도의 변화를 잰다.

## 참고자료

- 김충락·강근석, 『회귀분석』 2판, 교우사.
- KOCW, 부산대학교 김충락, 회귀분석(I) 2021-1.
- Cook, R. D., Weisberg, S. (1982). *Residuals and Influence in Regression*. Chapman & Hall.
- Belsley, D. A., Kuh, E., Welsch, R. E. (1980). *Regression Diagnostics*. Wiley.
