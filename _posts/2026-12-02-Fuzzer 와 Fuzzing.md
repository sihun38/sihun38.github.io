---
title: "Fuzzer 와 Fuzzing"
date: 2026-12-02 16:59:00 +0900
categories: [블로그/기술문서]
tags: []
---
**미션 목표** 
퍼징이 무엇인지 공부하고 여러가지 퍼저에 대해 알아보자

****

# 개요

버그 바운티나 취약점 탐색 방법을 공부하다 보면 퍼징(Fuzzing)이라는 단어를 자주 봤었다. 하지만 제대로 알지 못하고 단순히 입력을 많이 넣어서 취약점을 찾는 것 정도로만 알고 있었는데, 이번 미션을 통해 제대로 정리해 보려고 한다.

****

# 본론

## Fuzzing이란

Fuzzing은 프로그램에 예상하지 못한 입력을 자동으로 대량 생성해서 넣고, 그 과정에서 크래시, Hang, 메모리 오류가 생기는지 감시하여 버그를 찾는 테스트 기법이다. 여기서 Hang은 무한 루프나 데드락 등으로 프로그램이 정해진 시간 안에 끝나지 않는 상태를 말한다. 퍼징은 기법의 이름이고, 이를 자동으로 수행해 주는 도구를 Fuzzer라고 한다.


 지금은 입력을 받는 프로그램이라면 대부분 퍼징 대상이 될 수 있어서, 파일 파서, 브라우저, 운영체제 커널, IoT 기기의 펌웨어 등등 다양한 곳에 사용된다. 특히 힙이나 스택 버퍼 오버플로우, Use-After-Free(UAF) 같은 메모리 오류를 찾는 데 많이 쓰이는데, 이런 오류는 공격에 이용할 수 있는 취약점으로 이어지는 경우가 많아서 퍼징이 중요하게 여겨질 수 있다. 

## Fuzzer의 구성

Fuzzer는 일반적으로 다음과 같이 구성되어 있다. 

![image-20261202-170022](/assets/posts/Fuzzer-%EC%99%80-Fuzzing/image-20261202-170022.png)

![image-20261202-170042](/assets/posts/Fuzzer-%EC%99%80-Fuzzing/image-20261202-170042.png)
- 중앙 제어 시스템(Server / Master): 전체 컴포넌트 간 통신을 관리하고 작업을 조율한다. 여러 Worker를 동시에 돌리는 병렬, 분산 퍼징에서 특히 중요하다.

- 입력 생성기(Test Case Generator): 테스트할 입력을 생성(Generate)하고, 기존 입력을 변형하며, 크래시를 일으킨 입력을 최소화한다.

- 테스트 실행기(Worker): 생성된 입력으로 대상 프로그램을 실행하고, 실행 결과가 버그인지 판단한다. 판단할 때는 크래시, 타임아웃, 새니타이저 리포트 같은 걸 참고하며, 이렇게 버그 여부를 판정하는 부분을 오라클(Oracle)이라고 부른다. 퍼저가 만든 입력을 대상 프로그램이 받을 수 있는 형태로 바꿔서 전달하는 하네스도 이 부분에 포함된다.

- 로거(Logger): 문제가 발생한 테스트 케이스와 프로그램 출력, 스택 트레이스를 기록한다. 그림의 Logger에는 두 가지 역할이 섞여 있어서, 나눈다면 대표적으로 다음과 같이 나눌 수 있다.
    - 코퍼스(Corpus): 쓸모 있었던 입력들을 모아놓는 저장소이다. Worker가 새 커버리지를 찾으면 입력을 저장하고, Generator에 다음 변형의 재료로 보낸다.
    - Crash Storage: Worker가 비정상 동작을 찾으면 입력, 출력, 스택 트레이스를 저장하고, Generator가 최소화한 크래시 입력을 받는다.

퍼징은 실행 중에 프로그램 내부 정보를 얼마나 알고있느냐에 따라 세 가지로 나눌 수 있다.

- 블랙박스 퍼징: 프로그램 내부를 보지 않고, 크래시 여부나 출력처럼 겉으로 드러나는 결과만 본다. 준비가 거의 필요 없고 내부를 볼 수 없는 대상에도 쓸 수 있지만, 입력이 어디까지 들어갔는지 알 수 없어서 같은 부분을 반복하기 쉽다.

- 그레이박스 퍼징: 가벼운 계측으로 입력이 어떤 분기를 지나갔는지, 즉 코드 커버리지만 수집한다. 새로운 분기를 연 입력을 코퍼스에 저장하고 그 입력을 다시 변형하면서 점점 깊은 코드까지 들어간다. 현재 가장 많이 쓰는 방식이다.

- 화이트박스 퍼징: 심볼릭 실행으로 분기 조건 자체를 수식으로 추적하고, 아직 가 보지 않은 경로의 조건을 SMT 솔버로 풀어서 입력을 만든다. 정확하지만 분기마다 경로가 갈라져 경로 수가 폭발적으로 늘어나기 때문에 느리다.

그레이박스 퍼징이 브루트포스와 다른 점은 예시로 보면 쉽게 알 수 있다. 입력의 앞 4바이트가 `FUZZ`일 때만 크래시가 나고, 코드가 한 바이트씩 비교한다고 해 보자. 브루트포스는 최악의 경우 256⁴(약 43억)번을 시도해야 한다. 반면 그레이박스 퍼저는 첫 바이트가 `F`가 되어 새로운 분기가 열리는 순간 그 입력을 코퍼스에 저장하고, 그다음부터는 두 번째 바이트만 바꿔 보면 된다. 그래서 대략 256 × 4번 정도로 시도 횟수가 줄어든다.

또한 그레이박스라고 해서 소스 코드가 꼭 필요한 것은 아니다. 소스가 없는 바이너리도 AFL++의 QEMU 모드처럼 에뮬레이션으로 커버리지를 얻을 수 있고, 이 경우에도 그레이박스 퍼징에 해당한다.

****

## 퍼징 도구

퍼저의 전반적인 구조를 알아봤으니 이제 퍼징을 할 때 사용하는 도구를 알아보자. 여기서는 입력을 만드는 방식과 피드백 사용 여부에 따라 세 가지로 나눈다. 

### Mutation-based Fuzzing (Dumb Fuzzing)

기존의 정상 입력(시드, Seed)을 비트 반전, 바이트 삽입이나 삭제 같은 방식으로 무작위로 변형해서 입력을 만든다. 입력의 구조(파일 포맷, 프로토콜)를 몰라도 되기 때문에 Dumb Fuzzing이라고도 부른다.

**American Fuzzy Lop plus plus (AFL++)** 
시드를 변형하는 Mutation 방식이면서 커버리지 피드백도 사용하기 때문에, 아래의 Coverage-guided Fuzzing에도 해당한다. 소스 코드가 있으면 컴파일할 때 계측 코드를 넣고, 소스가 없는 바이너리는 QEMU 모드나 FRIDA 모드로 퍼징할 수 있다.

```bash
afl-fuzz -i seeds/ -o out/ -- ./target (퍼저가 만든 입력 경로)
```

이외의 도구:

- Radamsa (피드백 없이 입력 변형만 해 주는 도구)
- zzuf

### Generation-based Fuzzing (생성 기반 퍼징)

파일 포맷, 프로토콜 명세, 문법 같은 입력의 구조를 미리 정의해 두고, 그 구조에 맞는 입력을 처음부터 만들어 낸다. 입력의 구조를 알고 있어서 Smart Fuzzing이라고도 부른다. 구조를 정의하는 데 시간이 들지만, 형식이 맞지 않아서 앞단에서 걸러지는 입력을 줄일 수 있다.

**Peach Fuzzer** 
Pit 파일이라는 XML 파일에 데이터의 구조, 타입, 필드 간 관계(Data Model)와 메시지를 주고받는 순서(State Model)를 정의하면, 그 구조를 바탕으로 입력을 만들어 내는 퍼저이다. 생성 기반과 변형 기반 퍼징을 모두 지원하며, 파일 포맷과 네트워크 프로토콜 퍼징에 주로 쓰였다. 개발사인 Peach Tech는 2020년 GitLab에 인수되었고, 2021년에 핵심 엔진이 GitLab Protocol Fuzzer Community Edition이라는 이름으로 오픈소스로 공개되었다.

이외의 도구:
- boofuzz (Python 코드로 네트워크 프로토콜 구조를 정의하는 퍼저)
- Domato (웹용 DOM 퍼저, 문법을 바탕으로 HTML, CSS, JS를 생성)

### Coverage-guided Fuzzing (커버리지 기반 퍼징)

앞에서 설명한 그레이박스 퍼징 방식으로, 실행할 때 수집한 코드 커버리지를 피드백으로 받아 새로운 경로를 연 입력을 코퍼스에 저장하고, 그 입력을 다시 변형한다. 

**Honggfuzz** 
Google에서 공개한 피드백 기반 퍼저이다. 컴파일할 때 넣은 계측으로 얻는 소프트웨어 커버리지뿐만 아니라, Intel PT나 Intel BTS 같은 CPU의 하드웨어 기능으로도 커버리지를 수집할 수 있다. 멀티 프로세스, 멀티 스레드로 동작하고 프로세스를 새로 띄우지 않고 같은 함수를 반복해서 호출하는 persistent 모드를 지원해서 속도가 빠르다. 

```bash
honggfuzz -i seeds/ -- ./target (퍼저가 만든 입력 파일 경로)
```

이외의 도구:

- libFuzzer (LLVM에 포함된 in-process 퍼저)
- WinAFL (Windows 바이너리용 AFL)
- syzkaller (커널 퍼징)

---

## Sanitizers

퍼징 도구를 단독으로 사용할 수 있지만, 효율을 높이기 위해 다른 도구를 결합하여 사용하는 경우가 있다. 그중 가장 대표적인 것이 새니타이저(Sanitizer)이다.

새니타이저는 버그 탐지 도구로, Worker의 오라클 성능을 높이기 위해 함께 사용한다. 얘를 왜 사용하냐면 메모리 오류가 발생해도 프로그램이 항상 바로 죽는 것은 아닌 경우가 있디. 만약에 힙 버퍼를 1바이트 넘게 써도 옆 데이터만 조용히 덮어쓰고 정상 종료될 수 있는데, 퍼저 입장에서는 크래시가 나지 않았으니 이 버그를 놓치게 된다. 그래서 새니타이저를 붙이면 오류가 발생하는 순간 프로그램을 멈추고 리포트를 남기기 때문에, 퍼저가 이를 버그로 인식할 수 있다.

주로 사용하는 새니타이저는 다음과 같다.

|새니타이저|탐지 대상|
|---|---|
|ASan|버퍼 오버플로우, UAF 같은 메모리 접근 오류|
|MSan|초기화되지 않은 메모리 읽기|
|UBSan|정수 오버플로우 같은 정의되지 않은 동작(Undefined Behavior)|
|TSan|멀티스레드 data race|

ASan, MSan, TSan은 서로 함께 사용할 수 없어서 각각 따로 빌드해야 하고, ASan과 UBSan은 함께 사용할 수 있다.

커널용 새니타이저는 따로 있으며, 커널 퍼저인 syzkaller와 함께 사용한다.

|새니타이저|탐지 대상|
|---|---|
|KASAN|커널 메모리 접근 오류|
|KMSAN|초기화 안 된 커널 메모리 사용|
|KCSAN|커널 data race|
|UBSAN|커널의 undefined behavior|

syzkaller가 시스템 콜 시퀀스를 생성해서 실행하고, KASAN 같은 새니타이저가 버그를 판정하는 구조이다.

이 중 대표적인 도구 몇 개만 알아보자.

**AddressSanitizer (ASan)** ASan은 메모리 오류 탐지 도구로, 컴파일할 때 메모리에 접근하는 코드마다 검사 코드를 넣는다. 할당된 메모리 앞뒤에 접근하면 안 되는 영역인 레드존(Redzone)을 두고, 메모리 8바이트마다 섀도 메모리(Shadow Memory) 1바이트를 대응시켜 해당 메모리에 접근해도 되는지를 기록해 둔다. 그리고 메모리에 접근할 때마다 섀도 메모리를 확인한다. 해제된 메모리는 바로 재사용하지 않고 잠시 격리(Quarantine)해 두어서 Use-After-Free도 잡아낸다. 힙, 스택, 전역 변수의 범위 밖 접근, Use-After-Free, Double Free 등을 탐지하며, 실행 속도는 보통 2배 정도 느려진다.

ASan은 오류를 찾으면 기본적으로 종료 코드 1로 프로그램을 끝낸다. 크래시를 시그널로 판단하는 퍼저와 함께 쓸 때는 `ASAN_OPTIONS=abort_on_error=1`을 줘서 abort(SIGABRT)로 종료하게 만들면 크래시로 인식된다.

퍼저와 함께 사용할 때는 다음과 같이 빌드한다.

```bash
# libFuzzer + ASan
clang -g -fsanitize=fuzzer,address harness.c target.c -o fuzz_target

# AFL++ + ASan
AFL_USE_ASAN=1 afl-clang-fast target.c -o target
```

**UBSan** UBSan(UndefinedBehaviorSanitizer)은 C/C++ 표준에서 정의되지 않은 동작을 실행 중에 잡아내는 도구이다. signed 정수 오버플로우, 자료형 크기를 넘는 비트 시프트, 널 포인터나 정렬되지 않은 포인터 역참조, 크기를 컴파일 때 알 수 있는 배열의 범위 밖 인덱스 등을 탐지한다. 실행 비용이 작고 ASan과 함께 사용할 수 있어서 `-fsanitize=address,undefined`처럼 같이 붙이는 경우가 많다.

UBSan은 기본 설정에서 리포트만 출력하고 실행을 계속한다. 위 결과도 오류 리포트 뒤에 result가 출력되고 정상 종료(종료 코드 0)되기 때문에, 이대로는 퍼저가 버그로 인식하지 못한다. 그래서 퍼징할 때는 `-fno-sanitize-recover=all` 옵션을 줘서 오류가 나면 바로 종료하게 하고, 필요하면 `UBSAN_OPTIONS=abort_on_error=1`로 abort하게 만든다.

```bash
gcc -g -fsanitize=undefined -fno-sanitize-recover=all int_overflow.c -o int_overflow
UBSAN_OPTIONS=abort_on_error=1 ./int_overflow  
```

****

# 느낀점

이전에는 "대량으로 입력을 넣어서 취약점을 찾는다"라고 가볍게 알고 있었는데, 이번 글을 작성하다 보니 퍼징의 스케일도 크고 깊이도 상당하다는 것을 알게 되었다. 나중에 실제로는 퍼징을 어떻게 사용하는지 경험해보고자 Fuzzing101(https://github.com/antonio-morales/fuzzing101)을 통해 문제를 풀고 Write-up을 작성하려고 한다.

그런데 퍼저는 주로 대량의 입력을 자동으로 넣어서 일부러 크래시를 일으키는 도구인데, 그럼 이런 작업은 AI로도 가능하지 않을까? 라는 의문을 가졌다. 그래서 관련 내용을 찾아보다가 Google Project Zero의 블로그 글을 발견했다(https://projectzero.google/2026/10/fuzzing-v-AI.html). 자세히 읽어보진 않았지만, V8을 대상으로 LLM 기반 버그 탐지 에이전트(BigSleep)와 기존 퍼저(Fuzzilli)를 여러 조건에서 비교한 글인 것 같아서, 읽어보고 두 방식이 어떤 차이가 있는지 탐구해보고 싶다.

**참고자료** 
https://tjdmin1.tistory.com/22 https://github.com/AFLplusplus/AFLplusplus https://github.com/googleprojectzero/Jackalope https://github.com/google/honggfuzz/blob/master/docs/USAGE.md https://peachtech.gitlab.io/peach-fuzzer-community https://about.gitlab.com/blog/gitlab-open-sources-protocol-fuzz-test-engine/ https://clang.llvm.org/docs/AddressSanitizer.html https://clang.llvm.org/docs/UndefinedBehaviorSanitizer.html