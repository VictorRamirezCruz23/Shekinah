import { defineConfig } from 'vite';

export default defineConfig({
    build: {
        target: 'es2020',
        sourcemap: false,
        rolldownOptions: {
            output: {
                codeSplitting: {
                    groups: [
                        {
                            name: 'firebase-auth',
                            test: /node_modules[\\/](@firebase[\\/]auth|firebase[\\/]auth)/,
                        },
                        {
                            name: 'firebase-firestore',
                            test: /node_modules[\\/](@firebase[\\/]firestore|firebase[\\/]firestore)/,
                        },
                        {
                            name: 'firebase-core',
                            test: /node_modules[\\/](@firebase|firebase)/,
                        },
                        {
                            name: 'gsap',
                            test: /node_modules[\\/]gsap/,
                        },
                        {
                            name: 'three',
                            test: /node_modules[\\/]three/,
                        },
                    ],
                },
            },
        },
    },
});
