attribute vec3 a_position;
attribute vec2 a_uv;

uniform mat4 u_modelViewMatrix;
uniform mat4 u_projectionMatrix;

varying highp vec2 v_uv;

void main() {
    gl_Position = u_projectionMatrix * u_modelViewMatrix 
        * vec4(a_position, 1.0);

    v_uv = a_uv;
}