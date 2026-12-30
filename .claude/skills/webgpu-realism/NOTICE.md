# 고지

이 스킬의 기법 설명과 `assets/starter.html`의 일부(피부색 계산과 흡수 자료, 직사각형 빛, 3D 세포 결의 발상, 혈액 반응 식, 톤 곡선, 조명 수치)는 아래 저작물에서 옮기거나 정리했다. 시작 파일을 바탕으로 만든 결과물을 배포할 때 이 고지를 함께 둔다.

## Nobody

https://github.com/EddizEge/nobody

MIT License

Copyright (c) 2026 Ediz Ege Mercan

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## Linearly transformed cosines, by Eric Heitz, Jonathan Dupuy, Stephen Hill and David Neubelt

`edgeK`와 `form`(`assets/starter.html`)은 참조 셰이더의 `IntegrateEdgeVec`를 따른다. 출처: https://github.com/selfshadow/ltc_code

    Copyright (c) 2017, Eric Heitz, Jonathan Dupuy, Stephen Hill and David Neubelt.
    All rights reserved.

    Redistribution and use in source and binary forms, with or without
    modification, are permitted provided that the following conditions are met:

    * If you use (or adapt) the source code in your own work, please include a
      reference to the paper:

      Real-Time Polygonal-Light Shading with Linearly Transformed Cosines.
      Eric Heitz, Jonathan Dupuy, Stephen Hill and David Neubelt.
      ACM Transactions on Graphics (Proceedings of ACM SIGGRAPH 2016) 35(4), 2016.
      Project page: https://eheitzresearch.wordpress.com/415-2/

    * Redistributions of source code must retain the above copyright notice, this
      list of conditions and the following disclaimer.

    * Redistributions in binary form must reproduce the above copyright notice,
      this list of conditions and the following disclaimer in the documentation
      and/or other materials provided with the distribution.

    THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
    AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
    IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
    DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
    FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
    DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
    SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
    CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
    OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
    OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.

## pcg3d, by Mark Jarzynski and Marc Olano

`assets/starter.html`의 `h3`에 있는 정수 해시(계수 `1664525u`).
From "Hash Functions for GPU Rendering" (JCGT 2020). Source: https://github.com/markjarzynski/PCG3D

    Copyright 2020 Mark Jarzynski & Marc Olano

MIT License. 전문은 위 Nobody 항목의 허가문과 같다.

## Distance function snippets, by Inigo Quilez

`assets/starter.html`의 `smin`, `ell`(타원체 거리 근사), `nrm`(사면체 기울기), `shadow`(부드러운 그림자)는 그의 글에 나온 방식을 따른다.
Source: https://iquilezles.org/articles/smin/, https://iquilezles.org/articles/ellipsoids/, https://iquilezles.org/articles/normalsSDF/ and https://iquilezles.org/articles/rmshadows/.
The code snippets of his articles are published under the MIT License.

    Copyright (c) Inigo Quilez

MIT License. 전문은 위 Nobody 항목의 허가문과 같다.
