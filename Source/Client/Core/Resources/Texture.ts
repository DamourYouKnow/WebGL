import { Resource } from "./Resource";
import { Context } from "../Graphics/Graphics";

// TODO: Allow binding texture before image loading is complete
export class Texture extends Resource {
    public readonly Texture: WebGLTexture;

    private image: HTMLImageElement;

    // TODO: Suppport passing image data without Image element
    public constructor(
        context: Context, 
        image: HTMLImageElement
    ) {
        super(context);

        this.image = image;
        this.Texture = context.WebGL.createTexture();

        context.WebGL.bindTexture(context.WebGL.TEXTURE_2D, this.Texture);

        // Pre-load single magenta pixel
        context.WebGL.texImage2D(
            context.WebGL.TEXTURE_2D,
            0,
            context.WebGL.RGBA,
            1, 1,
            0,
            context.WebGL.RGBA,
            context.WebGL.UNSIGNED_BYTE,
            new Uint8Array([255, 0, 255, 255]),
        );

        // Load texture from image
        context.WebGL.pixelStorei(context.WebGL.UNPACK_FLIP_Y_WEBGL, true);
        
        context.WebGL.texImage2D(
            context.WebGL.TEXTURE_2D,
            0,
            context.WebGL.RGBA, context.WebGL.RGBA,
            context.WebGL.UNSIGNED_BYTE,
            image
        );

        if (isPowerOf2(image.width) && isPowerOf2(image.height)) {
            context.WebGL.generateMipmap(context.WebGL.TEXTURE_2D);
        }
        else {
            context.WebGL.texParameteri(
                context.WebGL.TEXTURE_2D, 
                context.WebGL.TEXTURE_WRAP_S, 
                context.WebGL.CLAMP_TO_EDGE
            );

            context.WebGL.texParameteri(
                context.WebGL.TEXTURE_2D, 
                context.WebGL.TEXTURE_WRAP_T, 
                context.WebGL.CLAMP_TO_EDGE
            );

            context.WebGL.texParameteri(
                context.WebGL.TEXTURE_2D, 
                context.WebGL.TEXTURE_MIN_FILTER, 
                context.WebGL.LINEAR
            );
        }

    }
}

function isPowerOf2(value: number) {
    return (value & (value - 1)) == 0;
}
