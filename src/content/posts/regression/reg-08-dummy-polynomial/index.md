---
title: '회귀분석 - 가변수 회귀와 다항회귀'
published: 2026-11-22
draft: false
description: '범주형 설명변수를 가변수로 넣는 법(기준 범주, 가변수 함정, 효과 코딩), 기울기가 다른 회귀와 교호작용, 두 회귀직선의 동일성 검정(차우 검정), 구간별 선형회귀, 다항회귀의 차수 결정과 중심화, 직교다항식을 정리한다.'
series: '회귀분석'
seriesOrder: 8
tags: ['통계학', '회귀분석', 'R']
---

김충락·강근석 『회귀분석』 2판과 KOCW 회귀분석(II) 1~2주 범위다. 회귀분석(II)는 [회귀분석(I)](/posts/reg-04-multiple-regression)의 선형모형 틀을 그대로 두고 설명변수 쪽을 확장하는 데서 시작한다. 범주형 변수는 0/1 가변수로, 곡선 관계는 $x$의 거듭제곱 항으로 넣으면 여전히 **모수에 대해 선형**인 모형이므로 지금까지의 추정과 검정이 그대로 적용된다. 예시는 `mtcars`(연비 `mpg`, 무게 `wt`, 변속기 `am`, 실린더 수 `cyl`)와 `cars`다.

```r title="환경 설정"
options(digits = 4)
mt <- transform(mtcars, am = factor(am, labels = c("자동", "수동")), cyl = factor(cyl))
```

## 1. 가변수

### 1.1 두 범주

변속기($D_i = 1$ 수동, 0 자동)를 넣은 모형

$$
y_i = \beta_0 + \beta_1x_i + \gamma D_i + \varepsilon_i
$$

은 두 집단에 기울기가 같고 절편만 다른 평행선 두 개를 적합한다. 자동 변속기는 $\beta_0 + \beta_1x$, 수동은 $(\beta_0 + \gamma) + \beta_1x$이다. $\gamma$는 **같은 무게에서** 두 집단의 평균 차이다. 이 모형은 공분산분석(ANCOVA)과 같다([생명과학통계 ANCOVA](/posts/biostat-ancova)).

### 1.2 여러 범주와 가변수 함정

범주가 $c$개이면 가변수를 $c - 1$개 넣는다. $c$개를 모두 넣으면 가변수의 합이 절편 열 $\mathbf{1}$과 같아 완전 공선성이 생긴다(**가변수 함정**). 빠진 범주가 **기준 범주**이고, 각 가변수의 계수는 기준 범주와의 차이다.

| 코딩 | 범주 $j$의 값 | 계수의 의미 | R |
|---|---|---|---|
| 기준 범주(처리) | 자기 범주 1, 나머지 0 | 기준과의 차이 | `contr.treatment` (기본) |
| 효과 코딩 | 자기 범주 1, 마지막 범주 $-1$ | 전체 평균과의 차이 | `contr.sum` |
| 절편 제거 | $c$개 모두, 절편 없음 | 각 범주의 절편 | `~ 0 + factor` |

어느 코딩이든 적합값과 SSE는 같다. 열공간이 같기 때문이다. 바뀌는 것은 계수의 해석뿐이다. 범주 변수 전체가 필요한지는 개별 $t$가 아니라 $c - 1$개 가변수를 함께 빼는 **부분 F검정**으로 본다. 개별 $t$는 기준 범주를 무엇으로 잡느냐에 따라 달라진다.

```r title="실린더 수(3범주): 코딩에 따라 계수는 달라도 적합은 같다"
f1 <- lm(mpg ~ wt + cyl, data = mt)
f2 <- lm(mpg ~ wt + cyl, data = mt, contrasts = list(cyl = "contr.sum"))
rbind(처리코딩 = coef(f1), 효과코딩 = coef(f2))
c(SSE1 = sum(resid(f1)^2), SSE2 = sum(resid(f2)^2))
anova(lm(mpg ~ wt, data = mt), f1)   # 실린더 전체의 부분 F검정 (q = 2)
```

```text
         (Intercept)     wt   cyl6    cyl8
처리코딩       33.99 -3.206 -4.256 -6.0709
효과코딩       30.55 -3.206  3.442 -0.8134
 SSE1  SSE2 
183.1 183.1 
Analysis of Variance Table

Model 1: mpg ~ wt
Model 2: mpg ~ wt + cyl
  Res.Df RSS Df Sum of Sq    F Pr(>F)   
1     30 278                            
2     28 183  2      95.3 7.29 0.0028 **
---
Signif. codes:  0 ‘***’ 0.001 ‘**’ 0.01 ‘*’ 0.05 ‘.’ 0.1 ‘ ’ 1
```

처리 코딩에서 `cyl6`은 4기통 대비 6기통의 차이이고, 효과 코딩에서 `cyl1`은 4기통이 세 범주 평균보다 얼마나 높은지다.

## 2. 기울기가 다른 회귀

### 2.1 교호작용

$$
y_i = \beta_0 + \beta_1x_i + \gamma D_i + \delta(D_ix_i) + \varepsilon_i
$$

이면 자동은 $\beta_0 + \beta_1x$, 수동은 $(\beta_0 + \gamma) + (\beta_1 + \delta)x$로 절편과 기울기가 모두 다르다. $\delta$는 두 집단의 **기울기 차이**다. 교호작용이 있으면 $\gamma$는 "$x = 0$에서의 집단 차이"가 되어 단독으로 해석하면 안 된다. 집단 차이가 $x$에 따라 $\gamma + \delta x$로 변하기 때문이다.

### 2.2 두 회귀직선의 비교

| 가설 | 축소모형 | 검정 |
|---|---|---|
| 평행 ($\delta = 0$) | 절편만 다름 | 교호작용 항의 $t$ (또는 F) |
| 같은 절편 ($\gamma = 0$, $\delta$ 자유) | 기울기만 다름 | $t$ |
| 일치 ($\gamma = \delta = 0$) | 한 직선 | 부분 F, $q = 2$ |

일치 가설의 부분 F검정은 **차우 검정**이라고도 한다. 두 집단을 따로 적합한 SSE의 합이 완전모형의 SSE와 같으므로($\text{SSE}_F = \text{SSE}_1 + \text{SSE}_2$), 통계량은

$$
F = \frac{[\text{SSE}_{\text{pooled}} - (\text{SSE}_1 + \text{SSE}_2)]/p}{(\text{SSE}_1 + \text{SSE}_2)/(n_1 + n_2 - 2p)}
$$

이다($p$는 집단별 모형의 계수 수). 이 검정은 두 집단의 오차분산이 같다고 가정한다.

```r title="무게-연비 관계가 변속기에 따라 다른가"
fF <- lm(mpg ~ wt * am, data = mt)       # 절편, 기울기 모두 다름
summary(fF)$coefficients
fP <- lm(mpg ~ wt + am, data = mt)       # 평행
f0 <- lm(mpg ~ wt, data = mt)            # 한 직선
anova(f0, fP, fF)
# 차우 검정: 따로 적합한 SSE의 합 = 완전모형 SSE
sse_sep <- sum(sapply(split(mt, mt$am), function(g) sum(resid(lm(mpg ~ wt, data = g))^2)))
c(따로적합 = sse_sep, 완전모형 = sum(resid(fF)^2))
```

```text
            Estimate Std. Error t value  Pr(>|t|)
(Intercept)   31.416     3.0201  10.402 4.001e-11
wt            -3.786     0.7856  -4.819 4.551e-05
am수동        14.878     4.2640   3.489 1.621e-03
wt:am수동     -5.298     1.4447  -3.667 1.017e-03
Analysis of Variance Table

Model 1: mpg ~ wt
Model 2: mpg ~ wt + am
Model 3: mpg ~ wt * am
  Res.Df RSS Df Sum of Sq    F Pr(>F)   
1     30 278                            
2     29 278  1       0.0  0.0  0.986   
3     28 188  1      90.3 13.4  0.001 **
---
Signif. codes:  0 ‘***’ 0.001 ‘**’ 0.01 ‘*’ 0.05 ‘.’ 0.1 ‘ ’ 1
따로적합 완전모형 
     188      188
```

교호작용이 유의하다. 수동 변속기 차가 무게에 따라 연비가 더 빠르게 떨어진다. 평행 모형에서는 변속기 효과가 거의 0으로 나와 "변속기는 연비와 무관하다"고 잘못 결론 낼 수 있다. 실제로는 가벼운 차에서는 수동이, 무거운 차에서는 자동이 연비가 좋다. 두 직선이 만나는 무게는 $\gamma + \delta x = 0$에서 $x = 14.878/5.298 \approx 2.81$(2,810 lb)이다. 마지막 줄은 두 집단을 따로 적합한 SSE의 합이 교호작용 모형의 SSE와 같음을 확인한 것이고, 한 직선 대 교호작용 모형의 부분 F(차우 검정, $q = 2$)는 $[(278 - 188)/2]/(188/28) \approx 6.7$이다.

```r base title="변속기별 회귀직선 (교호작용 모형)"
cols <- c("steelblue", "firebrick")
plot(mpg ~ wt, data = mt, pch = 16, col = cols[mt$am], xlab = "무게 (1000 lb)", ylab = "연비 (mpg)")
b <- coef(fF)
abline(b[1], b[2], col = cols[1], lwd = 2)
abline(b[1] + b[3], b[2] + b[4], col = cols[2], lwd = 2)
legend("topright", levels(mt$am), col = cols, pch = 16, lwd = 2, bty = "n")
```
![변속기별 회귀직선](./images/interaction.png)

## 3. 구간별 선형회귀

$x$가 어떤 값 $\xi$(**매듭**)를 넘으면 기울기가 바뀌지만 직선은 이어진다고 하자.

$$
y_i = \beta_0 + \beta_1x_i + \beta_2(x_i - \xi)_+ + \varepsilon_i, \qquad (u)_+ = \max(u, 0)
$$

$x < \xi$에서 기울기 $\beta_1$, $x \ge \xi$에서 $\beta_1 + \beta_2$이고 $x = \xi$에서 연속이다. $\xi$를 알면 $(x - \xi)_+$를 새 설명변수로 넣은 선형모형이므로 지금까지의 방법이 그대로 적용된다. $\beta_2 = 0$의 $t$검정이 "기울기 변화가 있는가"를 묻는다. 매듭이 여럿이면 항을 더하면 되고, 이것이 1차 스플라인이다([14편](/posts/reg-14-nonlinear-nonparametric)). $\xi$를 모르면 모형이 $\xi$에 대해 비선형이 되어, 격자에서 SSE를 최소로 하는 $\xi$를 찾는다.

연속 조건 없이 구간마다 따로 직선을 적합하려면 $D_i = I(x_i \ge \xi)$와 $D_ix_i$를 넣는다(2절의 모형). 그러면 $\xi$에서 직선이 끊어진다.

## 4. 다항회귀

### 4.1 모형과 차수

$$
y_i = \beta_0 + \beta_1x_i + \beta_2x_i^2 + \cdots + \beta_mx_i^m + \varepsilon_i
$$

는 $x, x^2, \dots, x^m$을 설명변수로 둔 중회귀다. 차수는 낮은 것부터 하나씩 올리며(**전진**) 최고차항의 $t$검정이 유의하지 않을 때 멈추거나, 높은 차수에서 하나씩 내린다(**후진**). 원칙은 다음과 같다.

- **계층 원칙.** $x^2$을 넣으면 $x$도 넣는다. $x$를 빼면 모형이 $x$의 원점 이동에 따라 달라진다($(x - c)^2$을 전개하면 일차항이 생긴다).
- **낮은 차수.** 2차, 많아야 3차를 넘기지 않는다. 고차 다항식은 자료 양 끝에서 크게 진동하고(룽게 현상), 외삽이 매우 위험하다. 더 유연한 곡선이 필요하면 스플라인을 쓴다.

### 4.2 중심화와 공선성

$x$가 모두 양수이면 $x$와 $x^2$은 강하게 상관되어 VIF가 커진다. $x$를 평균에서 뺀 $u = x - \bar x$로 $\beta_0 + \beta_1u + \beta_2u^2$를 적합하면 상관이 크게 줄어든다. 이것은 [7편](/posts/reg-07-multicollinearity)에서 말한 **비본질적** 공선성으로, 적합값과 최고차항의 검정은 바뀌지 않고 낮은 차수 계수의 해석과 수치 안정성만 좋아진다. 중심화 후 $\beta_1$은 $x = \bar x$에서의 기울기다.

### 4.3 직교다항식

더 나아가 $P_0(x) = 1, P_1(x), \dots, P_m(x)$를 자료점에서 서로 직교하도록($\sum_iP_j(x_i)P_k(x_i) = 0$) 만들면, $\mathbf{X}'\mathbf{X}$가 대각행렬이 되어

- 각 계수가 다른 계수와 독립적으로 $\hat\alpha_j = \sum_i P_j(x_i)y_i/\sum_iP_j(x_i)^2$로 구해지고,
- 차수를 올려도 앞 계수가 바뀌지 않으며,
- $j$차 항의 제곱합이 $\hat\alpha_j^2\sum P_j(x_i)^2$로 따로 떨어진다(순차 제곱합 = 부분 제곱합).

$x^j$를 앞의 $P_0, \dots, P_{j-1}$에 대해 그람-슈미트 직교화한 것이 $P_j$다([QR 분해](/posts/la-orthonormal)). R의 `poly(x, m)`이 이것을 만든다. $x$가 등간격이면 실험계획법의 직교대비 계수표와 같다.

```r title="cars: 2차항이 필요한가, 원시 다항식과 직교다항식 비교"
raw <- lm(dist ~ speed + I(speed^2), data = cars)
orth <- lm(dist ~ poly(speed, 2), data = cars)
summary(raw)$coefficients
summary(orth)$coefficients
c(원시_상관 = cor(cars$speed, cars$speed^2),
  중심화_상관 = with(cars, cor(speed - mean(speed), (speed - mean(speed))^2)),
  같은적합 = all.equal(fitted(raw), fitted(orth)))
```

```text
            Estimate Std. Error t value Pr(>|t|)
(Intercept)  2.47014   14.81716  0.1667   0.8683
speed        0.91329    2.03422  0.4490   0.6555
I(speed^2)   0.09996    0.06597  1.5153   0.1364
                Estimate Std. Error t value  Pr(>|t|)
(Intercept)        42.98      2.146  20.026 1.189e-24
poly(speed, 2)1   145.55     15.176   9.591 1.211e-12
poly(speed, 2)2    23.00     15.176   1.515 1.364e-01
  원시_상관 중심화_상관    같은적합 
    0.97948    -0.09553     1.00000
```

원시 다항식에서는 $x$와 $x^2$의 상관이 0.98이라 일차항과 이차항이 모두 유의하지 않게 나온다. 직교다항식에서는 일차항이 매우 유의하고 이차항은 유의하지 않다. 두 모형의 적합값은 같고 **최고차항의 $t$값도 같다**. 결론은 "2차항이 필요하다는 증거는 약하다"이다. [3편](/posts/reg-03-residual-analysis)의 적합결여 검정과 같은 결론이다.

```r base title="1차, 2차, 6차 다항식"
g <- data.frame(speed = seq(4, 25, length.out = 200))
plot(dist ~ speed, data = cars, pch = 16, col = "grey50", xlab = "속도 (mph)", ylab = "제동거리 (ft)")
for (m in c(1, 2, 6)) lines(g$speed, predict(lm(dist ~ poly(speed, m), data = cars), g),
                            lwd = 2, col = c("black", "steelblue", NA, NA, NA, "firebrick")[m])
legend("topleft", c("1차", "2차", "6차"), col = c("black", "steelblue", "firebrick"), lwd = 2, bty = "n")
```
![차수별 다항회귀](./images/poly-degrees.png)

6차 다항식은 자료 양 끝에서 흔들린다. 적합도는 조금 좋아지지만 예측에는 쓸 수 없다.

## 비교

| 모형 | 식 | 두 집단의 관계 |
|---|---|---|
| 한 직선 | $\beta_0 + \beta_1x$ | 같음 |
| 평행선 | $+\gamma D$ | 절편만 다름 |
| 교호작용 | $+\gamma D + \delta Dx$ | 절편과 기울기가 다름 |
| 구간별(연속) | $\beta_0 + \beta_1x + \beta_2(x - \xi)_+$ | $\xi$에서 기울기만 바뀜 |

| | 원시 다항식 $x^j$ | 중심화 $(x - \bar x)^j$ | 직교다항식 $P_j(x)$ |
|---|---|---|---|
| 적합값 | 같음 | 같음 | 같음 |
| 최고차항 검정 | 같음 | 같음 | 같음 |
| 낮은 차수 계수 | 공선성으로 불안정 | 안정 | 서로 독립 |
| 차수를 올릴 때 | 모든 계수가 바뀜 | 모든 계수가 바뀜 | 앞 계수 불변 |
| 해석 | 쉬움 | $\bar x$에서의 기울기 | 어려움 |

## 정리

- 범주 $c$개는 가변수 $c - 1$개. 코딩은 계수의 해석만 바꾸고, 범주 전체의 효과는 부분 F로 검정한다.
- 교호작용 $Dx$는 기울기 차이다. 교호작용이 있으면 주효과를 단독으로 해석하지 않는다.
- 두 직선의 일치는 차우 검정(부분 F, $q = 2$)으로, 기울기 변화점은 $(x - \xi)_+$ 항으로 본다.
- 다항회귀는 계층 원칙과 낮은 차수를 지키고, 중심화나 직교다항식으로 공선성을 피한다.

## 참고자료

- 김충락·강근석, 『회귀분석』 2판, 교우사.
- KOCW, 부산대학교 김충락, 회귀분석(II) 2021-2.
- Kutner, M. H. 외, *Applied Linear Statistical Models*, 5th ed., 8장.
- Chow, G. C. (1960). Tests of equality between sets of coefficients in two linear regressions. *Econometrica*, 28, 591–605.
