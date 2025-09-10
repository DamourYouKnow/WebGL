export async function requestTextFile(url: string): Promise<string> {
    const response = await fetch(url, {
        method: 'GET',
        mode: 'same-origin',
        cache: 'no-cache',
        headers: {
            'Content-Type': 'text/plain'
        }
    });

    const responseText = await response.text();
    return responseText;
}

type ImageFormat = 'jpeg' | 'png' | 'gif' | string;

export async function requestImage(
    url: string,
    format?: ImageFormat
): Promise<HTMLImageElement> {
    const response = await fetch(url, {
        method: 'GET',
        mode: 'same-origin',
        headers: {
            'Content-Type': format != null ? 
                `image/${format}` : undefined             
        }
    });

    const responseContentType = response.headers.get('Content-Type');
    if (responseContentType && responseContentType.startsWith('image/')) {
        format = responseContentType.slice('image/'.length);
    } 

    const responseData = await response.arrayBuffer();

    const blob = new Blob([responseData], { 
        type: responseContentType || `image/${format}` 
    });

    const imageUrl = URL.createObjectURL(blob);

    return new Promise((resolve, reject) => {
        const image = new Image();
        image.src = imageUrl;

        image.onload = function() {
            resolve(image);
            URL.revokeObjectURL(imageUrl);
        };

        image.onerror = function(event) {
            reject(Error(`Loading image error\n${event.toString()}`));
        };

        image.onabort = function(event) {
            reject(Error(`Loading image aborted\n${event.toString()}`));
        };
    });
}