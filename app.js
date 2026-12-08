const canvas = document.getElementById("glCanvas");
const gl = canvas.getContext("webgl", { antialias: true, depth: true });

const titleEl = document.getElementById("conceptTitle");
const descriptionEl = document.getElementById("conceptDescription");
const codeEl = document.getElementById("codeContent");
const codeNoteEl = document.getElementById("codeNote");
const experimentEl = document.getElementById("experimentArea");
const activeEffectEl = document.getElementById("activeEffect");
const statusEl = document.getElementById("viewerStatus");

const state = {
  concept: "home",
  rotationX: -0.25,
  rotationY: 0.55,
  scale: 1,
  perspective: true,
  ambient: true,
  diffuse: true,
  specular: true,
  lightX: -2.0,
  lightY: 2.2,
  lightZ: 2.8,
  depth: true,
  texture: true,
  filter: "LINEAR",
  wrap: "REPEAT",
  uvScale: 2.0,
  animate: false,
  dragging: false,
  lastX: 0,
  lastY: 0
};

const concepts = {
  home: {
    title: "기본 구체",
    description: `프로그램을 실행하면 체커 패턴 텍스처가 적용된 3D 구체가 나타납니다. 텍스처 매핑은 2D 이미지의 색상 정보를 3D 물체 표면에 대응시키는 방법입니다.

구체를 마우스로 드래그하면 회전합니다. 표면의 무늬가 구체의 표면에 붙어 함께 움직이는 것을 확인할 수 있습니다. 기본 화면에서는 텍스처, 주변광, 난반사, 정반사, 깊이 검사가 켜져 있습니다.

왼쪽 메뉴의 핵심 개념을 순서대로 선택하면 각 기능의 원리와 실제 구현 코드, 직접 값을 바꿔보는 실험을 확인할 수 있습니다.`,
    code: `// 구체의 텍스처 좌표를 정점마다 저장
texcoords.push(lon / longitudeBands, 1 - lat / latitudeBands);

// 텍스처를 GPU에 연결
gl.activeTexture(gl.TEXTURE0);
gl.bindTexture(gl.TEXTURE_2D, checkerTexture);
gl.uniform1i(locations.texture, 0);

// 구체의 삼각형들을 화면에 그리기
gl.drawElements(
  gl.TRIANGLES,
  sphere.indices.length,
  gl.UNSIGNED_SHORT,
  0
);`,
    note: "아래 코드는 app.js의 실제 구체 생성 및 렌더링 부분에서 가져왔습니다. 기본 상태는 Linear Filtering과 Repeat Wrapping입니다."
  },
  coordinates: {
    title: "Coordinate System",
    description: `좌표계는 점이나 물체의 위치를 숫자로 표현하기 위한 기준입니다. 3D 그래픽에서는 같은 점이라도 어떤 좌표계를 기준으로 표현하는지에 따라 값의 의미가 달라집니다.

이 프로젝트에서는 다음 좌표를 사용합니다.

• 객체 좌표(Object Coordinates): 구체를 처음 생성할 때 각 정점의 x, y, z 위치를 나타냅니다. 구체 중심을 기준으로 정점이 배치됩니다.
• 텍스처 좌표(Texture Coordinates): 이미지의 어느 위치 색상을 정점에 대응시킬지 나타냅니다. u, v 값은 보통 0~1 범위를 사용합니다.
• 월드 좌표(World Coordinates): 모델 변환을 적용한 뒤 장면에서의 위치입니다. 이 프로젝트에서는 변환된 정점 위치와 광원 위치를 이용해 조명을 계산합니다.
• 화면 좌표(Window Coordinates): 투영과 뷰포트 변환을 거쳐 최종적으로 Canvas의 픽셀 위치에 표시되는 좌표입니다.

구체의 각 정점에는 3D 위치와 텍스처 좌표가 함께 저장됩니다. Vertex Shader에서는 모델 행렬로 위치를 변환하고 텍스처 좌표를 Fragment Shader로 전달합니다.`,
    code: `// 구체 정점의 객체 좌표 생성
positions.push(x, y, z);

// 같은 정점에 대응하는 텍스처 좌표 생성
texcoords.push(lon / longitudeBands, 1 - lat / latitudeBands);

// Vertex Shader에서 월드 위치와 텍스처 좌표 계산
vec4 worldPosition = uModel * vec4(aPosition, 1.0);
vPosition = worldPosition.xyz;
vTexcoord = aTexcoord * uUvScale;`,
    note: "positions와 texcoords는 createSphere()에서 실제 생성됩니다. worldPosition과 vTexcoord는 실제 Vertex Shader 코드입니다."
  },
  filtering: {
    title: "Texture Filtering",
    description: `텍스처 필터링은 텍스처 이미지의 색상을 화면의 픽셀에 어떤 방식으로 대응시킬지 결정합니다. 텍스처의 픽셀과 화면의 픽셀이 항상 일대일로 대응하지 않기 때문에 확대하거나 축소할 때 샘플링 방식이 필요합니다.

Nearest(최근접)는 화면에서 필요한 위치와 가장 가까운 텍스처 픽셀 하나를 골라 그 색을 그대로 사용합니다. 주변 픽셀의 색을 섞지 않기 때문에 원래 픽셀 경계가 뚜렷하게 유지됩니다. 이미지를 크게 확대하면 네모난 픽셀이나 계단 현상이 눈에 띌 수 있습니다.

Linear(선형)는 해당 위치 주변의 텍스처 픽셀 4개를 참고하고, 각 픽셀까지의 거리를 기준으로 색상을 보간합니다. 그 결과 픽셀 사이에 중간 색상이 만들어져 경계가 부드러워집니다. 대신 이미지가 확대될 때 다소 흐릿하게 보일 수 있습니다.

MIN_FILTER는 텍스처가 화면에서 작아지는 축소 상황에 사용할 필터이고, MAG_FILTER는 커지는 확대 상황에 사용할 필터입니다. 이 프로그램은 두 상황에 같은 필터를 적용합니다. Nearest와 Linear를 바꿔 체커 패턴의 경계를 비교해 보세요.`,
    code: `// 텍스처가 화면에서 축소될 때 사용할 필터
gl.texParameteri(
  gl.TEXTURE_2D,
  gl.TEXTURE_MIN_FILTER,
  filter
);

// 텍스처가 화면에서 확대될 때 사용할 필터
gl.texParameteri(
  gl.TEXTURE_2D,
  gl.TEXTURE_MAG_FILTER,
  filter
);

// filter 값은 gl.NEAREST 또는 gl.LINEAR
const filter = state.filter === "NEAREST"
  ? gl.NEAREST
  : gl.LINEAR;`,
    note: "위 코드는 실제 updateTextureSettings()의 설정입니다. 메뉴에서 필터를 바꾸면 MIN_FILTER와 MAG_FILTER가 함께 변경됩니다."
  },
  wrapping: {
    title: "Texture Wrapping",
    description: `텍스처 좌표 u, v는 보통 0부터 1 사이에서 이미지의 위치를 나타냅니다. 하지만 같은 무늬를 반복해서 입히기 위해 텍스처 좌표를 1보다 크게 만들거나, 범위를 벗어난 좌표를 사용할 수도 있습니다. Wrapping은 이때 좌표를 처리하는 방식입니다.

Repeat는 텍스처를 반복해서 이어 붙입니다. 예를 들어 u가 1.2라면 다음 반복 이미지의 0.2 위치를 사용하는 것처럼 동작합니다. 바닥 타일이나 벽돌처럼 무늬를 반복하고 싶을 때 사용할 수 있습니다.

Clamp to Edge는 좌표가 0~1 범위를 벗어나면 텍스처의 가장자리 색상을 사용합니다. 따라서 텍스처가 반복되지 않고 가장자리 색이 늘어난 것처럼 보입니다.

아래 UV 반복 값을 조절하면 Vertex Shader에서 텍스처 좌표에 해당 값이 곱해집니다. 이때 Repeat와 Clamp를 바꾸면 반복 무늬가 이어지는지, 가장자리 색으로 고정되는지 비교할 수 있습니다.`,
    code: `// S 방향 좌표의 범위 처리
gl.texParameteri(
  gl.TEXTURE_2D,
  gl.TEXTURE_WRAP_S,
  wrap
);

// T 방향 좌표의 범위 처리
gl.texParameteri(
  gl.TEXTURE_2D,
  gl.TEXTURE_WRAP_T,
  wrap
);

// wrap은 gl.REPEAT 또는 gl.CLAMP_TO_EDGE
const wrap = state.wrap === "CLAMP"
  ? gl.CLAMP_TO_EDGE
  : gl.REPEAT;

// Vertex Shader에서 UV 반복 값 적용
vTexcoord = aTexcoord * uUvScale;`,
    note: "위 코드는 실제 updateTextureSettings()와 Vertex Shader에서 사용합니다. UV 반복 값은 Texture Wrapping 메뉴의 슬라이더로 조절합니다."
  },
  buffer: {
    title: "Buffer",
    description: `버퍼(Buffer)는 그래픽 처리에 필요한 데이터를 저장하는 메모리 공간입니다. 이 프로젝트에서는 정점 데이터와 인덱스 데이터를 GPU 버퍼에 저장하고, 화면을 그릴 때 색상 버퍼와 깊이 버퍼를 사용합니다.

Vertex Buffer는 정점의 위치, 법선, 텍스처 좌표처럼 정점마다 필요한 데이터를 GPU에 전달합니다. Index Buffer는 어떤 정점들을 연결해 삼각형을 만들지 나타내는 인덱스를 저장합니다.

Depth Buffer는 화면의 각 픽셀에 대응하는 깊이 정보를 저장합니다. 여러 표면이 같은 화면 위치에 겹칠 때 깊이 값을 비교해 카메라에 더 가까운 표면이 보이도록 합니다. 이 비교 과정을 Depth Test라고 합니다.

Frame Buffer는 렌더링 결과를 담는 대상입니다. 현재 프로젝트는 별도의 Framebuffer 객체를 생성하지 않고 WebGL이 제공하는 기본 화면 버퍼에 직접 렌더링합니다. Buffer 메뉴에서는 앞뒤로 겹친 두 구체를 그려 Depth Test의 차이를 확인할 수 있습니다. 깊이 검사가 켜져 있으면 뒤쪽 구체가 앞쪽 구체에 가려지고, 끄면 나중에 그려진 뒤쪽 구체가 앞쪽 구체 위에 덮여 보입니다.`,
    code: `// 정점 데이터를 GPU의 ARRAY_BUFFER에 전달
const buffer = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
gl.bufferData(
  gl.ARRAY_BUFFER,
  new Float32Array(data),
  gl.STATIC_DRAW
);

// 인덱스 데이터를 ELEMENT_ARRAY_BUFFER에 전달
gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
gl.bufferData(
  gl.ELEMENT_ARRAY_BUFFER,
  new Uint16Array(sphere.indices),
  gl.STATIC_DRAW
);

// 깊이 검사 켜기 또는 끄기
if (state.depth) {
  gl.enable(gl.DEPTH_TEST);
} else {
  gl.disable(gl.DEPTH_TEST);
}

// 색상 버퍼와 깊이 버퍼 지우기
gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);`,
    note: "Buffer 메뉴에서 두 구체가 겹치도록 렌더링해 Depth Test on/off 차이를 직접 확인할 수 있습니다. 별도 Framebuffer 객체를 생성하는 실험은 포함하지 않고 기본 화면 버퍼를 사용합니다."
  },
  geometry: {
    title: "Geometry",
    description: `3D 물체는 정점(Vertex)과 정점들을 연결한 면으로 표현할 수 있습니다. 이 프로젝트의 구체도 여러 정점을 격자 형태로 배치하고, 인접한 정점 3개씩 연결해 삼각형 면을 만듭니다.

위도 방향과 경도 방향으로 구간을 나누면 구체 표면의 정점이 만들어집니다. 구간을 더 많이 나누면 삼각형 수가 증가해 곡면을 더 세밀하게 표현할 수 있지만, 처리해야 하는 데이터도 많아집니다.

각 정점에는 위치뿐 아니라 조명 계산을 위한 법선 벡터와 텍스처 매핑을 위한 텍스처 좌표도 함께 저장합니다.`,
    code: `// 정점의 위치, 법선, 텍스처 좌표 저장
positions.push(x, y, z);
normals.push(x, y, z);
texcoords.push(
  lon / longitudeBands,
  1 - lat / latitudeBands
);

// 정점 3개씩 연결해 삼각형 2개 생성
indices.push(first, second, first + 1);
indices.push(second, second + 1, first + 1);

// 인덱스 데이터를 이용해 삼각형 렌더링
gl.drawElements(
  gl.TRIANGLES,
  sphere.indices.length,
  gl.UNSIGNED_SHORT,
  0
);`,
    note: "실제 구체는 createSphere(36, 36)으로 생성됩니다. 이 설정에서는 1,369개의 정점과 2,592개의 삼각형이 만들어집니다."
  },
  transform: {
    title: "Transformation",
    description: `Transformation은 물체의 위치, 회전, 크기를 바꾸는 과정입니다. 이 프로젝트에서는 회전 X, 회전 Y, 크기 값을 사용해 모델 행렬을 구성합니다.

회전 행렬은 지정한 축을 기준으로 정점을 회전시키고, 크기 행렬은 x, y, z 방향의 크기를 조절합니다. 행렬을 곱해 여러 변환을 하나의 모델 행렬로 결합한 다음 Vertex Shader에 전달합니다.

변환 순서에 따라 결과가 달라질 수 있습니다. 아래 회전과 크기 값을 조절하고 구체의 방향과 크기가 어떻게 달라지는지 확인해 보세요.`,
    code: `// Y축 회전 행렬
function rotationY(angle) {
  const c = Math.cos(angle), s = Math.sin(angle);
  return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1];
}

// X축 회전, Y축 회전, 크기 변환을 결합
const model = multiply(
  multiply(rotationY(state.rotationY), rotationX(state.rotationX)),
  scaling(state.scale)
);

// 모델 행렬을 Vertex Shader에 전달
gl.uniformMatrix4fv(
  locations.model,
  false,
  new Float32Array(model)
);`,
    note: "위 코드는 실제 회전 행렬 함수와 drawScene()의 모델 행렬 계산 부분입니다. 실험 슬라이더 값이 state에 반영됩니다."
  },
  projection: {
    title: "Viewing & Projection",
    description: `Viewing은 카메라가 장면을 바라보는 위치와 방향을 정하는 과정이고, Projection은 3D 공간을 2D 화면에 표현하는 방법입니다.

Perspective(원근 투영)는 카메라에서 멀리 있는 물체가 작게 보이고 가까운 물체가 크게 보이는 방식입니다. 실제 눈으로 보는 원근감과 비슷합니다.

Orthographic(직교 투영)는 거리에 따라 물체의 크기가 달라지지 않습니다. 평행한 선이 화면에서도 평행하게 유지되는 특징이 있어 도면이나 정확한 크기 비교에 활용할 수 있습니다.

이 프로그램에서는 두 투영 행렬 중 하나를 선택해 구체를 화면에 표시합니다. 버튼을 바꾸어 원근감의 차이를 비교해 보세요.`,
    code: `// 카메라의 뷰 행렬에서 z 방향으로 이동
const view = identity();
view[14] = -3.2;

// 투영 방식 선택
const projection = state.perspective
  ? perspective(Math.PI / 4, aspect, 0.1, 100)
  : orthographic(
      -1.75 * aspect, 1.75 * aspect,
      -1.75, 1.75, 0.1, 100
    );

// 투영 행렬을 Vertex Shader에 전달
gl.uniformMatrix4fv(
  locations.projection,
  false,
  new Float32Array(projection)
);`,
    note: "위 코드는 실제 drawScene()에서 사용하는 뷰 행렬과 투영 방식 선택 코드입니다."
  },
  shader: {
    title: "Shader",
    description: `Shader는 GPU에서 실행되어 정점과 픽셀의 처리 방법을 정하는 프로그램입니다. 이 프로젝트는 Vertex Shader와 Fragment Shader를 사용합니다.

Vertex Shader는 각 정점의 위치를 모델, 뷰, 투영 행렬로 변환해 화면에 표시될 위치를 계산합니다. 동시에 정점의 법선, 월드 위치, 텍스처 좌표를 Fragment Shader로 전달합니다.

Fragment Shader는 화면에 그려질 각 단편의 색상을 계산합니다. 이 프로젝트에서는 광원과 표면 방향을 이용해 조명을 계산하고, 텍스처에서 가져온 색상을 적용합니다.

두 셰이더는 varying 변수인 vNormal, vPosition, vTexcoord를 통해 데이터를 주고받습니다.`,
    code: `// 실제 Vertex Shader의 핵심 부분
uniform float uUvScale;
vec4 worldPosition = uModel * vec4(aPosition, 1.0);
vPosition = worldPosition.xyz;
vNormal = mat3(uModel) * aNormal;
vTexcoord = aTexcoord * uUvScale;
gl_Position = uProjection * uView * worldPosition;

// 실제 Fragment Shader의 텍스처 적용 부분
if (uTextureOn) {
  vec4 texColor = texture2D(uTexture, vTexcoord);
  color *= texColor.rgb;
}
gl_FragColor = vec4(color, 1.0);`,
    note: "위 코드는 app.js에 작성된 실제 Vertex Shader와 Fragment Shader에서 발췌했습니다. 전체 셰이더는 vertexSource와 fragmentSource에 있습니다."
  },
  lighting: {
    title: "Lighting & Shading",
    description: `조명은 광원의 위치와 표면의 방향을 이용해 물체의 밝기와 색상을 계산합니다. 이 프로젝트에서는 Ambient, Diffuse, Specular 세 가지 성분을 사용합니다.

Ambient(주변광)는 여러 방향에서 들어오는 간접적인 빛을 단순화한 성분입니다. 광원의 방향과 관계없이 기본 밝기를 더해 어두운 부분이 완전히 검게 보이지 않도록 합니다.

Diffuse(난반사)는 표면에 빛이 닿는 방향에 따라 밝기가 달라지는 성분입니다. 표면의 법선 N과 광원 방향 L의 내적을 이용합니다. 두 방향이 가까울수록 값이 커져 더 밝게 표현됩니다.

Specular(정반사)는 반사된 빛이 관찰자 방향으로 향할 때 나타나는 하이라이트입니다. 이 프로젝트에서는 반사 벡터와 관찰자 방향의 내적을 이용해 반짝임을 계산합니다.

광원 X, Y, Z 값을 움직이면 광원의 월드 위치가 바뀌고 구체의 밝은 부분과 하이라이트 위치가 달라집니다. X는 좌우, Y는 위아래, Z는 앞뒤 방향의 위치를 조절합니다. 각 조명 성분도 켜고 끄며 비교해 보세요.`,
    code: `// JavaScript에서 슬라이더로 조절한 광원 위치를 셰이더에 전달
gl.uniform3f(locations.light, state.lightX, state.lightY, state.lightZ);

// Fragment Shader에서 광원 방향과 관찰자 방향 계산
vec3 N = normalize(vNormal);
vec3 L = normalize(uLightPosition - vPosition);
vec3 V = normalize(vec3(0.0, 0.0, 3.5) - vPosition);

// Ambient: 기본 밝기 추가
if (uAmbientOn) {
  color += 0.22 * uBaseColor;
}

// Diffuse: 법선과 광원 방향의 내적
if (uDiffuseOn) {
  float diff = max(dot(N, L), 0.0);
  color += diff * uBaseColor * vec3(0.95, 0.97, 1.0);
}

// Specular: 반사 방향을 이용한 하이라이트
if (uSpecularOn) {
  vec3 R = reflect(-L, N);
  float spec = pow(max(dot(V, R), 0.0), 28.0);
  color += spec * vec3(1.0);
}`,
    note: "광원 위치 전달 코드는 실제 drawScene()에서, 조명 계산 코드는 실제 fragmentSource에서 발췌했습니다. Lighting & Shading 메뉴의 X/Y/Z 슬라이더로 광원 위치를 직접 변경할 수 있습니다."
  },
  texture: {
    title: "Texture Mapping",
    description: `Texture Mapping은 2D 이미지의 색상 정보를 3D 물체 표면에 대응시키는 과정입니다. 구체의 각 정점에는 텍스처 이미지에서 대응되는 위치를 나타내는 u, v 좌표가 저장됩니다.

이 프로그램은 별도의 이미지 파일 대신 작은 Canvas에 체커 패턴을 그려 텍스처 이미지를 만듭니다. 만들어진 텍스처를 GPU에 전달하고 Fragment Shader에서 texture2D()로 해당 위치의 색상을 가져옵니다.

텍스처 매핑을 끄고 켜면 조명만 적용된 구체와 무늬가 입혀진 구체를 비교할 수 있습니다.`,
    code: `// 오프스크린 Canvas에 체커 패턴을 그림
context.fillStyle = odd ? "#e6bd83" : "#477fae";
context.fillRect(x, y, tile, tile);

// Canvas 이미지를 WebGL 텍스처로 전달
gl.texImage2D(
  gl.TEXTURE_2D, 0, gl.RGBA,
  gl.RGBA, gl.UNSIGNED_BYTE, offscreen
);

// Fragment Shader에서 텍스처 색상 가져오기
vec4 texColor = texture2D(uTexture, vTexcoord);
color *= texColor.rgb;`,
    note: "위 코드는 createCheckerTexture()와 fragmentSource에서 발췌한 실제 코드입니다. 기본 화면에서는 텍스처 매핑이 켜져 있습니다."
  },
  interaction: {
    title: "Interaction & Animation",
    description: `Interaction은 사용자의 입력에 따라 그래픽 결과가 바뀌는 기능입니다. 이 프로젝트에서는 마우스 드래그로 구체를 회전시킵니다.

마우스를 누르면 현재 포인터 위치를 저장하고, 드래그 중에는 이전 위치와 현재 위치의 차이를 계산합니다. 이 이동량을 회전값에 더해 구체가 마우스 움직임을 따라 회전하도록 합니다.

Animation은 시간에 따라 상태를 계속 변경하고 화면을 다시 그리는 과정입니다. 자동 회전을 켜면 매 프레임 회전값을 조금씩 증가시킵니다.`,
    code: `// 마우스를 누른 위치 저장
canvas.addEventListener("pointerdown", event => {
  state.dragging = true;
  state.lastX = event.clientX;
  state.lastY = event.clientY;
  canvas.setPointerCapture(event.pointerId);
});

// 드래그한 거리만큼 회전값 변경
canvas.addEventListener("pointermove", event => {
  if (!state.dragging) return;
  const dx = event.clientX - state.lastX;
  const dy = event.clientY - state.lastY;
  state.rotationY += dx * 0.008;
  state.rotationX += dy * 0.008;
  state.lastX = event.clientX;
  state.lastY = event.clientY;
  if (state.concept === "transform") renderExperiment();
  drawScene();
});

canvas.addEventListener("pointerup", () => state.dragging = false);
canvas.addEventListener("pointercancel", () => state.dragging = false);

function animate() {
  if (state.animate) {
    state.rotationY += 0.008;
    if (state.concept === "transform") renderExperiment();
    drawScene();
  }
  requestAnimationFrame(animate);
}`,
    note: "위 코드는 실제 Canvas 포인터 이벤트와 animate() 함수에서 발췌했습니다. 드래그 회전은 기본 화면에서도 사용할 수 있습니다."
  }
};

function shader(type, source) {
  const s = gl.createShader(type);
  gl.shaderSource(s, source);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(s));
  }
  return s;
}

if (!gl) {
  statusEl.textContent = "WEBGL NOT AVAILABLE";
  statusEl.style.background = "#fff0ed";
  statusEl.style.color = "#b34c3c";
  descriptionEl.textContent = "이 브라우저에서는 WebGL을 사용할 수 없습니다. Chrome, Safari 또는 Edge에서 다시 실행해 주세요.";
  throw new Error("WebGL을 사용할 수 없습니다.");
}

const vertexSource = `
attribute vec3 aPosition;
attribute vec3 aNormal;
attribute vec2 aTexcoord;

uniform mat4 uModel;
uniform mat4 uView;
uniform mat4 uProjection;
uniform float uUvScale;

varying vec3 vNormal;
varying vec3 vPosition;
varying vec2 vTexcoord;

void main() {
  vec4 worldPosition = uModel * vec4(aPosition, 1.0);
  vPosition = worldPosition.xyz;
  vNormal = mat3(uModel) * aNormal;
  vTexcoord = aTexcoord * uUvScale;
  gl_Position = uProjection * uView * worldPosition;
}`;

const fragmentSource = `
precision mediump float;

uniform vec3 uLightPosition;
uniform vec3 uBaseColor;
uniform bool uAmbientOn;
uniform bool uDiffuseOn;
uniform bool uSpecularOn;
uniform bool uTextureOn;
uniform sampler2D uTexture;

varying vec3 vNormal;
varying vec3 vPosition;
varying vec2 vTexcoord;

void main() {
  vec3 N = normalize(vNormal);
  vec3 L = normalize(uLightPosition - vPosition);
  vec3 V = normalize(vec3(0.0, 0.0, 3.5) - vPosition);

  vec3 color = vec3(0.0);

  if (uAmbientOn) {
    color += 0.22 * uBaseColor;
  }

  if (uDiffuseOn) {
    float diff = max(dot(N, L), 0.0);
    color += diff * uBaseColor * vec3(0.95, 0.97, 1.0);
  }

  if (uSpecularOn) {
    vec3 R = reflect(-L, N);
    float spec = pow(max(dot(V, R), 0.0), 28.0);
    color += spec * vec3(1.0);
  }

  if (uTextureOn) {
    vec4 texColor = texture2D(uTexture, vTexcoord);
    color *= texColor.rgb;
  }

  gl_FragColor = vec4(color, 1.0);
}`;

const program = gl.createProgram();
gl.attachShader(program, shader(gl.VERTEX_SHADER, vertexSource));
gl.attachShader(program, shader(gl.FRAGMENT_SHADER, fragmentSource));
gl.linkProgram(program);

if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
  throw new Error(gl.getProgramInfoLog(program));
}
gl.useProgram(program);

const locations = {
  position: gl.getAttribLocation(program, "aPosition"),
  normal: gl.getAttribLocation(program, "aNormal"),
  texcoord: gl.getAttribLocation(program, "aTexcoord"),
  model: gl.getUniformLocation(program, "uModel"),
  view: gl.getUniformLocation(program, "uView"),
  projection: gl.getUniformLocation(program, "uProjection"),
  light: gl.getUniformLocation(program, "uLightPosition"),
  baseColor: gl.getUniformLocation(program, "uBaseColor"),
  ambient: gl.getUniformLocation(program, "uAmbientOn"),
  diffuse: gl.getUniformLocation(program, "uDiffuseOn"),
  specular: gl.getUniformLocation(program, "uSpecularOn"),
  textureOn: gl.getUniformLocation(program, "uTextureOn"),
  uvScale: gl.getUniformLocation(program, "uUvScale"),
  texture: gl.getUniformLocation(program, "uTexture")
};

function createSphere(latitudeBands, longitudeBands) {
  const positions = [];
  const normals = [];
  const texcoords = [];
  const indices = [];

  for (let lat = 0; lat <= latitudeBands; lat++) {
    const theta = lat * Math.PI / latitudeBands;
    const sinTheta = Math.sin(theta);
    const cosTheta = Math.cos(theta);

    for (let lon = 0; lon <= longitudeBands; lon++) {
      const phi = lon * 2 * Math.PI / longitudeBands;
      const x = Math.cos(phi) * sinTheta;
      const y = cosTheta;
      const z = Math.sin(phi) * sinTheta;

      positions.push(x, y, z);
      normals.push(x, y, z);
      texcoords.push(lon / longitudeBands, 1 - lat / latitudeBands);
    }
  }

  for (let lat = 0; lat < latitudeBands; lat++) {
    for (let lon = 0; lon < longitudeBands; lon++) {
      const first = lat * (longitudeBands + 1) + lon;
      const second = first + longitudeBands + 1;
      indices.push(first, second, first + 1);
      indices.push(second, second + 1, first + 1);
    }
  }

  return { positions, normals, texcoords, indices };
}

const sphere = createSphere(36, 36);

function makeBuffer(data, size, location) {
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  gl.vertexAttribPointer(location, size, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(location);
  return buffer;
}

makeBuffer(sphere.positions, 3, locations.position);
makeBuffer(sphere.normals, 3, locations.normal);
makeBuffer(sphere.texcoords, 2, locations.texcoord);

const indexBuffer = gl.createBuffer();
gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(sphere.indices), gl.STATIC_DRAW);

function createCheckerTexture() {
  const size = 128;
  const tile = 16;
  const offscreen = document.createElement("canvas");
  offscreen.width = size;
  offscreen.height = size;
  const context = offscreen.getContext("2d");

  for (let y = 0; y < size; y += tile) {
    for (let x = 0; x < size; x += tile) {
      const odd = ((x / tile) + (y / tile)) % 2;
      context.fillStyle = odd ? "#e6bd83" : "#477fae";
      context.fillRect(x, y, tile, tile);
    }
  }

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, offscreen);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  return texture;
}

const checkerTexture = createCheckerTexture();
gl.activeTexture(gl.TEXTURE0);
gl.bindTexture(gl.TEXTURE_2D, checkerTexture);
gl.uniform1i(locations.texture, 0);

function identity() {
  return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
}

function multiply(a, b) {
  const out = new Array(16);
  for (let col = 0; col < 4; col++) {
    for (let row = 0; row < 4; row++) {
      out[col * 4 + row] =
        a[0 * 4 + row] * b[col * 4 + 0] +
        a[1 * 4 + row] * b[col * 4 + 1] +
        a[2 * 4 + row] * b[col * 4 + 2] +
        a[3 * 4 + row] * b[col * 4 + 3];
    }
  }
  return out;
}

function rotationX(angle) {
  const c = Math.cos(angle), s = Math.sin(angle);
  return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1];
}

function rotationY(angle) {
  const c = Math.cos(angle), s = Math.sin(angle);
  return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1];
}

function scaling(value) {
  return [value, 0, 0, 0, 0, value, 0, 0, 0, 0, value, 0, 0, 0, 0, 1];
}

function perspective(fovy, aspect, near, far) {
  const f = 1 / Math.tan(fovy / 2);
  const nf = 1 / (near - far);
  return [
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, 2 * far * near * nf, 0
  ];
}

function orthographic(left, right, bottom, top, near, far) {
  return [
    2 / (right - left), 0, 0, 0,
    0, 2 / (top - bottom), 0, 0,
    0, 0, -2 / (far - near), 0,
    -(right + left) / (right - left),
    -(top + bottom) / (top - bottom),
    -(far + near) / (far - near), 1
  ];
}

function resizeCanvas() {
  const ratio = window.devicePixelRatio || 1;
  const width = Math.floor(canvas.clientWidth * ratio);
  const height = Math.floor(canvas.clientHeight * ratio);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
    gl.viewport(0, 0, width, height);
  }
}

function drawScene() {
  resizeCanvas();
  gl.clearColor(0.075, 0.12, 0.18, 1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

  if (state.depth) {
    gl.enable(gl.DEPTH_TEST);
  } else {
    gl.disable(gl.DEPTH_TEST);
  }

  const model = multiply(
    multiply(rotationY(state.rotationY), rotationX(state.rotationX)),
    scaling(state.scale)
  );
  const view = identity();
  view[14] = -3.2;

  const aspect = canvas.width / canvas.height;
  const projection = state.perspective
    ? perspective(Math.PI / 4, aspect, 0.1, 100)
    : orthographic(-1.75 * aspect, 1.75 * aspect, -1.75, 1.75, 0.1, 100);

  gl.uniformMatrix4fv(locations.view, false, new Float32Array(view));
  gl.uniformMatrix4fv(locations.projection, false, new Float32Array(projection));
  gl.uniform3f(locations.light, state.lightX, state.lightY, state.lightZ);
  gl.uniform1i(locations.ambient, state.ambient);
  gl.uniform1i(locations.diffuse, state.diffuse);
  gl.uniform1i(locations.specular, state.specular);
  gl.uniform1i(locations.textureOn, state.texture);
  gl.uniform1f(locations.uvScale, state.uvScale);

  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, checkerTexture);

  if (state.concept === "buffer") {
    const frontModel = model.slice();
    frontModel[12] = -0.28;
    frontModel[14] = 0.18;
    gl.uniformMatrix4fv(locations.model, false, new Float32Array(frontModel));
    gl.uniform3f(locations.baseColor, 0.25, 0.62, 0.92);
    gl.drawElements(gl.TRIANGLES, sphere.indices.length, gl.UNSIGNED_SHORT, 0);

    const backModel = model.slice();
    backModel[12] = 0.28;
    backModel[14] = -0.18;
    gl.uniformMatrix4fv(locations.model, false, new Float32Array(backModel));
    gl.uniform3f(locations.baseColor, 0.95, 0.48, 0.22);
    gl.drawElements(gl.TRIANGLES, sphere.indices.length, gl.UNSIGNED_SHORT, 0);
  } else {
    gl.uniformMatrix4fv(locations.model, false, new Float32Array(model));
    gl.uniform3f(locations.baseColor, 0.28, 0.62, 0.88);
    gl.drawElements(gl.TRIANGLES, sphere.indices.length, gl.UNSIGNED_SHORT, 0);
  }
}

function updateTextureSettings() {
  gl.bindTexture(gl.TEXTURE_2D, checkerTexture);
  const filter = state.filter === "NEAREST" ? gl.NEAREST : gl.LINEAR;
  const wrap = state.wrap === "CLAMP" ? gl.CLAMP_TO_EDGE : gl.REPEAT;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  drawScene();
}

function control(label, inner) {
  return `<label class="control-group"><span>${label}</span>${inner}</label>`;
}

function renderExperiment() {
  let html = "";

  if (state.concept === "transform") {
    html += control("회전 X", `<input id="rotateX" type="range" min="-180" max="180" value="${Math.round(state.rotationX * 180 / Math.PI)}"><span class="value">${Math.round(state.rotationX * 180 / Math.PI)}°</span>`);
    html += control("회전 Y", `<input id="rotateY" type="range" min="-180" max="180" value="${Math.round(state.rotationY * 180 / Math.PI)}"><span class="value">${Math.round(state.rotationY * 180 / Math.PI)}°</span>`);
    html += control("크기", `<input id="scale" type="range" min="50" max="150" value="${Math.round(state.scale * 100)}"><span class="value">${state.scale.toFixed(2)}</span>`);
  } else if (state.concept === "projection") {
    html += control("투영 방식", `<select id="projection"><option value="perspective" ${state.perspective ? "selected" : ""}>Perspective</option><option value="orthographic" ${!state.perspective ? "selected" : ""}>Orthographic</option></select>`);
  } else if (state.concept === "lighting") {
    html += control("Ambient", `<input id="ambient" type="checkbox" ${state.ambient ? "checked" : ""}>`);
    html += control("Diffuse", `<input id="diffuse" type="checkbox" ${state.diffuse ? "checked" : ""}>`);
    html += control("Specular", `<input id="specular" type="checkbox" ${state.specular ? "checked" : ""}>`);
    html += `<div class="control-group"><span>광원 위치 X</span><input id="lightX" type="range" min="-5" max="5" step="0.1" value="${state.lightX}"><span class="value">${state.lightX.toFixed(1)}</span></div>`;
    html += `<div class="control-group"><span>광원 위치 Y</span><input id="lightY" type="range" min="-5" max="5" step="0.1" value="${state.lightY}"><span class="value">${state.lightY.toFixed(1)}</span></div>`;
    html += `<div class="control-group"><span>광원 위치 Z</span><input id="lightZ" type="range" min="-5" max="5" step="0.1" value="${state.lightZ}"><span class="value">${state.lightZ.toFixed(1)}</span></div>`;
    html += `<span class="control-group">X: 좌우 · Y: 위아래 · Z: 앞뒤</span>`;
  } else if (state.concept === "buffer") {
    html += control("Depth Test", `<input id="depth" type="checkbox" ${state.depth ? "checked" : ""}>`);
    html += `<span class="control-group">두 구체가 겹친 부분을 보세요. Depth Test를 끄면 뒤쪽 구체가 앞쪽 구체를 덮습니다.</span>`;
  } else if (state.concept === "texture") {
    html += control("Texture Mapping", `<input id="texture" type="checkbox" ${state.texture ? "checked" : ""}>`);
  } else if (state.concept === "filtering") {
    html += control("Texture Filtering", `<select id="filter"><option value="NEAREST" ${state.filter === "NEAREST" ? "selected" : ""}>Nearest</option><option value="LINEAR" ${state.filter === "LINEAR" ? "selected" : ""}>Linear</option></select>`);
    html += `<span class="control-group">현재 필터: <strong>${state.filter === "NEAREST" ? "Nearest" : "Linear"}</strong> (확대와 축소에 동일하게 적용)</span>`;
  } else if (state.concept === "wrapping") {
    html += control("Texture Wrapping", `<select id="wrap"><option value="REPEAT" ${state.wrap === "REPEAT" ? "selected" : ""}>Repeat</option><option value="CLAMP" ${state.wrap === "CLAMP" ? "selected" : ""}>Clamp to Edge</option></select>`);
    html += `<div class="control-group"><span>UV 반복 값</span><input id="uvScale" type="range" min="1" max="8" step="0.5" value="${state.uvScale}"><span class="value">${state.uvScale.toFixed(1)}</span></div>`;
    html += `<span class="control-group">값을 높인 뒤 Repeat와 Clamp를 바꾸어 비교해 보세요.</span>`;
  } else if (state.concept === "interaction") {
    html += control("자동 회전", `<input id="animate" type="checkbox" ${state.animate ? "checked" : ""}>`);
  } else if (state.concept === "geometry") {
    html += `<span class="control-group">정점 수 <strong>${sphere.positions.length / 3}</strong></span><span class="control-group">삼각형 수 <strong>${sphere.indices.length / 3}</strong></span>`;
  } else if (state.concept === "shader") {
    html += `<span class="control-group">Vertex Shader → Fragment Shader → Frame Buffer</span>`;
  } else {
    html += `<span class="control-group">왼쪽 메뉴에서 개념을 선택해 실험해 보세요.</span>`;
  }

  experimentEl.innerHTML = html;
  bindExperimentControls();
}

function bindExperimentControls() {
  const byId = id => document.getElementById(id);

  if (byId("rotateX")) byId("rotateX").addEventListener("input", e => {
    state.rotationX = Number(e.target.value) * Math.PI / 180;
    const valueLabel = e.target.parentElement.querySelector(".value");
    if (valueLabel) valueLabel.textContent = `${e.target.value}°`;
    drawScene();
  });

  if (byId("rotateY")) byId("rotateY").addEventListener("input", e => {
    state.rotationY = Number(e.target.value) * Math.PI / 180;
    const valueLabel = e.target.parentElement.querySelector(".value");
    if (valueLabel) valueLabel.textContent = `${e.target.value}°`;
    drawScene();
  });

  if (byId("scale")) byId("scale").addEventListener("input", e => {
    state.scale = Number(e.target.value) / 100;
    const valueLabel = e.target.parentElement.querySelector(".value");
    if (valueLabel) valueLabel.textContent = state.scale.toFixed(2);
    drawScene();
  });

  if (byId("projection")) byId("projection").addEventListener("change", e => {
    state.perspective = e.target.value === "perspective";
    drawScene();
  });

  ["lightX", "lightY", "lightZ"].forEach(id => {
    if (byId(id)) byId(id).addEventListener("input", e => {
      state[id] = Number(e.target.value);
      const valueLabel = e.target.parentElement.querySelector(".value");
      if (valueLabel) valueLabel.textContent = state[id].toFixed(1);
      drawScene();
    });
  });

  ["ambient", "diffuse", "specular", "depth", "texture", "animate"].forEach(id => {
    if (byId(id)) byId(id).addEventListener("change", e => {
      state[id] = e.target.checked;
      drawScene();
    });
  });

  if (byId("filter")) byId("filter").addEventListener("change", e => {
    state.filter = e.target.value;
    updateTextureSettings();
  });

  if (byId("wrap")) byId("wrap").addEventListener("change", e => {
    state.wrap = e.target.value;
    updateTextureSettings();
  });

  if (byId("uvScale")) byId("uvScale").addEventListener("input", e => {
    state.uvScale = Number(e.target.value);
    const valueLabel = e.target.parentElement.querySelector(".value");
    if (valueLabel) valueLabel.textContent = state.uvScale.toFixed(1);
    drawScene();
  });
}

function selectConcept(name) {
  state.concept = name;
  document.querySelectorAll(".menu-item").forEach(button => {
    button.classList.toggle("active", button.dataset.concept === name);
  });

  const item = concepts[name];
  titleEl.textContent = item.title;
  descriptionEl.textContent = item.description;
  codeEl.textContent = item.code;
  codeNoteEl.textContent = item.note;
  activeEffectEl.textContent = `현재 선택: ${item.title}`;
  renderExperiment();
  drawScene();
}

document.getElementById("conceptMenu").addEventListener("click", event => {
  const button = event.target.closest(".menu-item");
  if (button) selectConcept(button.dataset.concept);
});

document.getElementById("resetButton").addEventListener("click", () => {
  Object.assign(state, {
    rotationX: -0.25, rotationY: 0.55, scale: 1,
    perspective: true, ambient: true, diffuse: true, specular: true,
    lightX: -2.0, lightY: 2.2, lightZ: 2.8,
    depth: true, texture: true, filter: "LINEAR", wrap: "REPEAT", uvScale: 2.0,
    animate: false
  });
  renderExperiment();
  drawScene();
});

document.getElementById("copyButton").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(codeEl.textContent);
    document.getElementById("copyButton").textContent = "복사 완료";
    setTimeout(() => document.getElementById("copyButton").textContent = "코드 복사", 1200);
  } catch {
    document.getElementById("copyButton").textContent = "복사 실패";
  }
});

canvas.addEventListener("pointerdown", event => {
  state.dragging = true;
  state.lastX = event.clientX;
  state.lastY = event.clientY;
  canvas.setPointerCapture(event.pointerId);
});

canvas.addEventListener("pointermove", event => {
  if (!state.dragging) return;
  const dx = event.clientX - state.lastX;
  const dy = event.clientY - state.lastY;
  state.rotationY += dx * 0.008;
  state.rotationX += dy * 0.008;
  state.lastX = event.clientX;
  state.lastY = event.clientY;
  if (state.concept === "transform") renderExperiment();
  drawScene();
});

canvas.addEventListener("pointerup", () => state.dragging = false);
canvas.addEventListener("pointercancel", () => state.dragging = false);

function animate() {
  if (state.animate) {
    state.rotationY += 0.008;
    if (state.concept === "transform") renderExperiment();
    drawScene();
  }
  requestAnimationFrame(animate);
}

window.addEventListener("resize", drawScene);
selectConcept("home");
animate();
