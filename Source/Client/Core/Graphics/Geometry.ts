import { App } from '../App';

import { 
    Context, 
    Attribute, 
    ArrayAttribute,
    Vector3ArrayAttribute,
    Vector2ArrayAttribute
} from './Graphics';

import { Vector3 } from '../Math/Vector';
import { ShaderProgram } from './Shader';
import { Pi } from '../Math/Math';
import { makeArray } from '../Utils';

// TODO: Refactor into seperate files
// TODO: Vertex class for grouping positions, uvs, normals, and other data

type Dimension = 2 | 3;

interface MeshData {
    vertices: Float32Array | number[],
    indices?: Uint16Array | number[],
    textureCoordinates?: Float32Array | number[],
    normals?: Float32Array | number[]
}


abstract class Mesh {
    public readonly Dimension: Dimension;

    public readonly Attributes: { [key: string]: Attribute } = { };

    protected shaderProgram: ShaderProgram;

    protected indices?: Uint16Array;

    protected abstract vertexArrayAttribute: ArrayAttribute<Float32Array>;
    protected normalArrayAttribute: Vector3ArrayAttribute;
    protected uvArrayAttribute: Vector2ArrayAttribute;

    private indexBuffer?: WebGLBuffer;

    public constructor(
        dimension: Dimension,
        shaderProgram: ShaderProgram, 
        meshData: MeshData
    ) {
        this.Dimension = dimension;
        this.SetShaderProgram(shaderProgram);

        // Create index buffer if applicable
        if (meshData.indices) {
            this.indices = makeArray(Uint16Array, meshData.indices);

            this.indexBuffer = this.createIndexBuffer(
                App.Instance.Context.WebGL
            );
        }

        // Create normal attribute array if applicable
        // Using 3D vectors, even in a 2D context
        if (meshData.normals) {
            this.normalArrayAttribute = new Vector3ArrayAttribute(
                this.shaderProgram,
                "a_normal",
                makeArray(Float32Array, meshData.normals)
            );
            
            this.SetAttribute(this.normalArrayAttribute);
        }

        // Create texture buffer if applicable
        if (meshData.textureCoordinates) {
            this.uvArrayAttribute = new Vector2ArrayAttribute(
                shaderProgram,
                "a_uv",
                makeArray(Float32Array, meshData.textureCoordinates)
            );

            this.SetAttribute(this.uvArrayAttribute);
        }
    }
    
    public Vertices(): Float32Array {
        return this.vertexArrayAttribute.Data;
    }

    public Indices(): Uint16Array | null {
        if (!this.indices) return null;
        return this.indices;
    }

    public TextureCoordinates(): Float32Array | null {
        if (!this.uvArrayAttribute) return null;
        return this.uvArrayAttribute.Data;
    }

    public Normals(): Float32Array | null {
        if (!this.normalArrayAttribute) return null;
        return this.normalArrayAttribute.Data;
    }

    public VertexSize(): number {
        return this.vertexArrayAttribute.Data.byteLength;
    }

    public IndexSize(): number {
        if (!this.indices) return 0;
        return this.indices.byteLength;
    }

    public VertexCount(): number {
        return this.vertexArrayAttribute.Data.length / this.Dimension;
    }

    public IndexCount(): number {
        if (!this.indices) return 0;
        return this.indices.length;
    }

    public SetAttribute(attribute: Attribute) {
        this.Attributes[attribute.Name] = attribute;
    }

    public GetAttribute<TAttribute extends Attribute>(
        name: string
    ): TAttribute | null {
        const foundAttribute = this.Attributes[name];
        if (foundAttribute) return foundAttribute as TAttribute;
        return null;
    }

    public GetIndexBuffer(): WebGLBuffer | null {
        return this.indexBuffer ? this.indexBuffer : null;
    }

    // TODO: Abstraction for context
    private createIndexBuffer(context: WebGLRenderingContext): WebGLBuffer {
        const indexBuffer = context.createBuffer();
        
        context.bindBuffer(context.ELEMENT_ARRAY_BUFFER, indexBuffer);
        
        context.bufferData(
            context.ELEMENT_ARRAY_BUFFER, 
            this.Indices(), 
            context.STATIC_DRAW
        );

        context.bindBuffer(context.ELEMENT_ARRAY_BUFFER, null);

        return indexBuffer;
    }

    // TODO: Create RenderOptions interface
    public Render(
        context: Context, 
        wireframe: boolean=false
    ) {
        if (wireframe) {
            // TODO
        }

        if (this.indices) {
            context.WebGL.bindBuffer(
                context.WebGL.ELEMENT_ARRAY_BUFFER, 
                this.indexBuffer
            );

            context.WebGL.drawElements(
                context.WebGL.TRIANGLES,
                this.IndexCount(),
                context.WebGL.UNSIGNED_SHORT,
                0
            );
        }
        else {
            context.WebGL.drawArrays(
                context.WebGL.TRIANGLES,
                0,
                this.VertexCount()
            );
        }
    }

    public SetShaderProgram(shaderProgram: ShaderProgram) {
        this.shaderProgram = shaderProgram;
    }
}

export class Mesh2 extends Mesh {
    protected vertexArrayAttribute: Vector3ArrayAttribute;

    public constructor(shaderProgram: ShaderProgram, meshData: MeshData) {
        super(2, shaderProgram, meshData);
    }
}

export class Mesh3 extends Mesh {
    protected vertexArrayAttribute: Vector3ArrayAttribute;
    protected barycentricArrayAttribute: Vector3ArrayAttribute;

    public constructor(shaderProgram: ShaderProgram, meshData: MeshData) {
        super(3, shaderProgram, meshData);

        // Create vertex position attribute array
        this.vertexArrayAttribute = new Vector3ArrayAttribute(
            this.shaderProgram,
            "a_position",
            makeArray(Float32Array, meshData.vertices),
        );

        this.SetAttribute(this.vertexArrayAttribute);

        // Create barycentric attribute
        // TODO: Only create when using wireframe shader program.
        // TODO: Use indices to create overlapping vertices.
        this.barycentricArrayAttribute = new Vector3ArrayAttribute(
            this.shaderProgram,
            "a_barycentric",
            makeArray(
                Float32Array,
                barycentricVertices(
                    this.vertexArrayAttribute.Data, 
                    this.indices
                )
            )
        );

        this.SetAttribute(this.barycentricArrayAttribute);
    }
}

export const Shapes = {
    triangle: function() {
        throw Error('Not implemented');
    },
    rectangle: function(
        shaderProgram: ShaderProgram,
        width: number=0.5, height: number=0.5
    ) {
        const vertices = new Float32Array([
            -width, -height,
            width, -height,
            width, height,
            -width, height
        ]);

        const indices = new Uint16Array([
            0, 2, 3,
            0, 1, 2
        ]);

        // TODO: Use index buffer.
        return new Mesh2(shaderProgram, {
            vertices: vertices,
            indices: indices
        });
    },
    circle: function(
        shaderProgram: ShaderProgram,
        radius: number=0.5, vertices: number=64
    ) {
        // TODO: Assert vertices >= 3

        const verticeArray = new Float32Array((vertices + 1) * 2);
        const indexArray = new Uint16Array(vertices * 3);
        const angleStep = (2.0 * Pi) / vertices;
        let currentAngle = 0.0;
        let index = 0;
        
        verticeArray[0] = 0.0;
        verticeArray[1] = 0.0;
        for (let vertex = 1; vertex < vertices + 1; vertex++) {
            verticeArray[vertex * 2] = radius * Math.cos(currentAngle);
            verticeArray[(vertex * 2) + 1] = radius * Math.sin(currentAngle);
            
            indexArray[index++] = 0;
            indexArray[index++] = vertex;
            indexArray[index++] = vertex != vertices ? vertex + 1 : 1;

            currentAngle += angleStep;
        }

        return new Mesh2(shaderProgram, {
            vertices: verticeArray,
            indices: indexArray
        });
    },
    box: function(
        shaderProgram: ShaderProgram,
        xLength: number=0.5, 
        yLength: number=0.5, 
        zLength: number=0.5
    ) {
        const halfX = xLength / 2;
        const halfY = yLength / 2;
        const halfZ = zLength / 2;

        // TODO: Duplicate vertices so we can add normals per vertex
        const vertices = new Float32Array([
            // Left face
            -halfX, halfY, halfZ, // Top-Left-Back
            -halfX, halfY, -halfZ, // Top-Left-Front
            -halfX, -halfY, halfZ, // Bottom-Left-Back
            -halfX, -halfY, -halfZ, // Bottom-Left-Front

            // Front face
            -halfX, halfY, -halfZ, // Top-Left-Front
            halfX, halfY, -halfZ, // Top-Right-Front
            -halfX, -halfY, -halfZ, // Bottom-Left-Front
            halfX, -halfY, -halfZ, // Bottom-Right-Front

            // Right face
            halfX, halfY, -halfZ, // Top-Right-Front
            halfX, halfY, halfZ, // Top-Right-Back 
            halfX, -halfY, -halfZ, // Bottom-Right-Front
            halfX, -halfY, halfZ, // Bottom-Right-Back

            // Back face
            halfX, halfY, halfZ, // Top-Right-Back
            -halfX, halfY, halfZ, // Top-Left-Back
            halfX, -halfY, halfZ, // Bottom-Right-Back
            -halfX, -halfY, halfZ, // Bottom-Left-Back

            // Top face
            -halfX, halfY, halfZ, // Top-Left-Back
            halfX, halfY, halfZ, // Top-Right-Back
            -halfX, halfY, -halfZ, // Top-Left-Front
            halfX, halfY, -halfZ, // Top-Right-Front

            // Bottom face
            -halfX, -halfY, -halfZ, // Bottom-Left-Front
            halfX, -halfY, -halfZ, // Bottom-Right-Front
            -halfX, -halfY, halfZ, // Bottom-Left-Back
            halfX, -halfY, halfZ // Bottom-Right-Back
        ]);
        
        const indices = new Uint16Array([
            0, 2, 3, 0, 3, 1, // Left
            4, 6, 7, 4, 7, 5, // Front
            8, 10, 11, 8, 11, 9, // Right
            12, 14, 15, 12, 15, 13, // Back
            16, 18, 19, 16, 19, 17, // Top
            20, 22, 23, 20, 23, 21 // Bottom
        ]);

        const normals = new Float32Array([
            -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, // Left
            0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, // Front
            1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, // Right
            0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, // Back
            0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, // Top
            0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0 // Bottom
        ]);

        const textureCoordinates = new Float32Array([
            0.0, 1.0, 1.0, 1.0, 0.0, 0.0, 1.0, 0.0, // Left face
            0.0, 1.0, 1.0, 1.0, 0.0, 0.0, 1.0, 0.0, // Front face
            0.0, 1.0, 1.0, 1.0, 0.0, 0.0, 1.0, 0.0, // Right face
            0.0, 1.0, 1.0, 1.0, 0.0, 0.0, 1.0, 0.0, // Back face
            0.0, 1.0, 1.0, 1.0, 0.0, 0.0, 1.0, 0.0, // Top face
            0.0, 1.0, 1.0, 1.0, 0.0, 0.0, 1.0, 0.0 // Bottom face
        ]);

        return new Mesh3(shaderProgram, {
            vertices: vertices,
            indices: indices,
            normals: normals,
            textureCoordinates: textureCoordinates
        });
    },
    sphere: function(
        shaderProgram: ShaderProgram,
        radius: number=0.5, slices: number=16
    ): Mesh3 {
        const vertexCount = 2 + (2 * slices * slices);
        
        const indexSize = (slices * 2 * 3 * 2) // Top and bottom triangles
            + ((slices - 1) * (2 * slices) * 3 * 2); // Middle quads
        
        const vertices = new Float32Array(vertexCount * 3);
        const indices = new Uint16Array(indexSize);
        const normals = new Float32Array(vertexCount * 3);

        const angleStep = Pi / slices;
        
        // Populate vertices
        // Top vertex
        vertices[0] = 0.0;
        vertices[1] = radius;
        vertices[2] = 0.0;
        
        // Middle vertices
        const azimuthSlices = slices;
        const azimuthIndices = (2 * slices);
        
        let currentVertexIndex = 3;
        let currentAzimuth = 0.0;
        let currentInclination = angleStep / 2;

        for (
            let azimuthSlice = 0;
            azimuthSlice < azimuthSlices;
            azimuthSlice++
        ) {
            for (
                let azimuthIndex = 0;
                azimuthIndex < azimuthIndices;
                azimuthIndex++
            ) {
                const vertexPosition = sphericalToCartesian(
                    radius, 
                    currentInclination, 
                    currentAzimuth
                );

                const normal = vertexPosition.Normalize();

                vertices[currentVertexIndex] = vertexPosition.x;
                normals[currentVertexIndex++] = normal.x;

                vertices[currentVertexIndex] = vertexPosition.y;
                normals[currentVertexIndex++] = normal.y;

                vertices[currentVertexIndex] = vertexPosition.z;
                normals[currentVertexIndex++] = normal.z;

                currentAzimuth += angleStep;
            }

            currentInclination += angleStep;
            
            // Should be 0 when inner loop terminates
            // Forcing back to 0 to ensure floating point precision
            currentAzimuth = 0.0; 
        }

        // Bottom vertex
        vertices[(vertexCount * 3) - 3] = 0.0;
        vertices[(vertexCount * 3) - 2] = -radius;
        vertices[(vertexCount * 3) - 1] = 0.0;

        // Populate indices
        // Helper function for calculating right-adjacent index
        const adjacentVertexIndex = (vertexIndex: number): number => {
            const row = Math.floor((vertexIndex - 1) / azimuthIndices);
            const column = (vertexIndex) % azimuthIndices;
            return (row * azimuthIndices) + column + 1;
        };

        // Top triangles
        let currentIndex = 0;

        for (
            let vertexIndex = 1;
            vertexIndex <= azimuthIndices;
            vertexIndex++
        ) {
            indices[currentIndex++] = 0;
            indices[currentIndex++] = vertexIndex;
            indices[currentIndex++] = adjacentVertexIndex(vertexIndex);
        }

        // Middle quads
        for (
            let vertexIndex = 1; 
            vertexIndex <= vertexCount - azimuthIndices - 2;
            vertexIndex++
        ) {
            indices[currentIndex++] = vertexIndex;
            indices[currentIndex++] = vertexIndex + azimuthIndices;
            indices[currentIndex++] = adjacentVertexIndex(
                vertexIndex + azimuthIndices
            );

            indices[currentIndex++] = vertexIndex;
            indices[currentIndex++] = adjacentVertexIndex(
                vertexIndex + azimuthIndices
            );
            indices[currentIndex++] = adjacentVertexIndex(vertexIndex);
        }


        // Bottom triangles
        for (
            let vertexIndex = vertexCount - azimuthIndices - 1;
            vertexIndex < vertexCount - 1;
            vertexIndex++
        ) {
            indices[currentIndex++] = vertexIndex;
            indices[currentIndex++] = vertexCount - 1;
            indices[currentIndex++] = adjacentVertexIndex(vertexIndex);
        }

        return new Mesh3(shaderProgram, {
            vertices: vertices,
            indices: indices,
            normals: normals
        });
    }
};

function sphericalToCartesian(
    radius: number, 
    inclinationRadians: number,
    azimuthRadians: number
): Vector3 {
    return new Vector3(
        radius * Math.sin(inclinationRadians) * Math.cos(azimuthRadians),
        radius * Math.cos(inclinationRadians),
        radius * Math.sin(inclinationRadians) * Math.sin(azimuthRadians)
    );
}

function barycentricVertices(
    vertices: Float32Array,
    indices?: Uint16Array,
): Float32Array {
    const coordinates: (number | null)[] = new Array(vertices.length);
    coordinates.fill(null);

    const barycentricTriangle = new Float32Array([
        1, 0, 0,
        0, 1, 0,
        0, 0, 1
    ]);
    
    // Use index array to determine the triangles each vertice belongs too
    if (indices) {
        for (let i = 0; i < indices.length; i++) {
            const vertexIndex = indices[i];
            const triangleIndex = i % barycentricTriangle.length;  
            
            if (coordinates[vertexIndex] != null) continue;

            coordinates[vertexIndex] = barycentricTriangle[triangleIndex];
        }
    }
    // Otherwise assume each 3-pair of vertices is a triangle
    else {
        for (let i = 0; i < vertices.length; i++) {
            const triangleIndex = i % barycentricTriangle.length;
            coordinates[i] = barycentricTriangle[triangleIndex];
        }
    }

    return new Float32Array(coordinates);
}