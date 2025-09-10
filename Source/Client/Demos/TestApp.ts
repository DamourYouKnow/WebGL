import { App } from '../Core/App';
import { Vector3 } from '../Core/Math/Vector';
import { Matrix4 } from '../Core/Math/Matrix';
import { Shaders, ShaderProgram } from '../Core/Graphics/Shader';
import { Key } from '../Core/InputManager';
import { Mesh3, Shapes } from '../Core/Graphics/Geometry';
import { requestImage } from '../Core/Web';

import { 
    ArrayAttribute, 
    Vector4ArrayAttribute 
} from '../Core/Graphics/Graphics';

import { makeArray } from '../Core/Utils';
import { Texture } from '../Core/Resources/Texture';

export default class TestApp extends App {
    private sp: ShaderProgram;
    private shape: Mesh3;

    public async Initialize() {
        this.Input.OnKeyDown(Key.W, () => console.log('W key pressed'));
        this.Input.OnKeyUp(Key.W, () => console.log('W key released'));
    
        const shaderProgram = Shaders.texture3D;
        this.sp = shaderProgram;

        const radius = 2;
        const shape = Shapes.box(
            shaderProgram, 
            radius, radius, radius
        );

        this.shape = shape;

        const projectionMatrixLocation = this.Context.WebGL.getUniformLocation(
            shaderProgram.GetProgram(),
            "u_projectionMatrix"
        );

        const modelViewMatrixLocation = this.Context.WebGL.getUniformLocation(
            shaderProgram.GetProgram(),
            "u_modelViewMatrix"
        );

        /*
        // Add some color for fun
        const vertices = Array.from(shape.Vertices());
        const colors = vertices.reduce((acc, cur, i) => {
            const value = (1 * Math.abs(cur)) / radius;
            if ((i + 1) % 3 == 0) {
                return [...acc, value, 1];
            }
            return [...acc, value];
        }, []);

        const colorArrayAttribute = new Vector4ArrayAttribute(
            shaderProgram,
            "a_color",
            makeArray(Float32Array, colors)
        );
        shape.SetAttribute(colorArrayAttribute);
        */
        
        // TODO: Move to mesh render
        this.Context.WebGL.useProgram(shaderProgram.GetProgram());

        const cat = await requestImage('assets/textures/cat.jpg');
        const texture = new Texture(this.Context, cat);

        this.Context.WebGL.activeTexture(this.Context.WebGL.TEXTURE0);
       
        this.Context.WebGL.bindTexture(
            this.Context.WebGL.TEXTURE_2D, 
            texture.Texture
        );
        
        const samplerLocation = this.Context.WebGL.getUniformLocation(
            shaderProgram.GetProgram(),
            "u_sampler"
        );
        this.Context.WebGL.uniform1i(samplerLocation, 0);


        this.Context.WebGL.viewport(
            0, 0, 
            this.Canvas.width, this.Canvas.height
        );

        this.Context.WebGL.clearColor(0.5, 0.5, 0.5, 0.9);
        this.Context.WebGL.clearDepth(1.0);
        this.Context.WebGL.enable(this.Context.WebGL.DEPTH_TEST);
        this.Context.WebGL.depthFunc(this.Context.WebGL.LEQUAL);

        const fieldOfView = 45;
        const aspect = this.Canvas.width / this.Canvas.height;
        const zNear = 0.1;
        const zFar = 100;

        const projectionMatrix = Matrix4.CreatePerspectiveHorizontalFOV(
            fieldOfView, 
            aspect,
            zNear, zFar
        );

        const viewMatrix = Matrix4.CreateView(
            new Vector3(0, 2, -8),
            Vector3.Up,
            Vector3.Zero
        );

        this.Context.WebGL.uniformMatrix4fv(
            projectionMatrixLocation,
            false,
            projectionMatrix.ValuesColumnMajor()
        );

        this.Context.WebGL.uniformMatrix4fv(
            modelViewMatrixLocation,
            false,
            viewMatrix.ValuesColumnMajor()
        );

        shape.Render(this.Context);
    }

    public Update(deltaTime: number) {
        //this.shape.Render(this.Context, false);
        //return;

        const runtime = this.GetRuntime();
        const speed = runtime * 2.5;

        const cameraPosition = new Vector3(
            Math.sin(speed),
            Math.sin(speed * 0.5), 
            Math.cos(speed)
        ).Normalize().Scale(8);

        const viewMatrix = Matrix4.CreateView(
            cameraPosition,
            Vector3.Up,
            Vector3.Zero
        );

        const modelViewMatrixLocation = this.Context.WebGL.getUniformLocation(
            this.sp.GetProgram(),
            "u_modelViewMatrix"
        );

        this.Context.WebGL.uniformMatrix4fv(
            modelViewMatrixLocation,
            false,
            viewMatrix.ValuesColumnMajor()
        );

        this.shape.Render(this.Context, false);
    }
}