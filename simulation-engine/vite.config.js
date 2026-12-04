"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const path_1 = __importDefault(require("path"));
const vite_1 = require("vite");
const plugin_react_1 = __importDefault(require("@vitejs/plugin-react"));
exports.default = (0, vite_1.defineConfig)({
    plugins: [(0, plugin_react_1.default)()],
    server: {
        port: 5174,
        host: '127.0.0.1',
        proxy: {
            '/api': {
                // API_TARGET points a second dashboard at another server (e.g. a soak copy); default is the live one.
                target: process.env.API_TARGET || 'http://127.0.0.1:3000',
                changeOrigin: true
            },
            '/teller': {
                target: process.env.API_TARGET || 'http://127.0.0.1:3000',
                changeOrigin: true
            }
        }
    },
    build: {
        outDir: 'dist-client',
        emptyOutDir: true,
        rollupOptions: {
            input: {
                main: path_1.default.resolve(__dirname, 'index.html'),
                play: path_1.default.resolve(__dirname, 'play.html')
            }
        }
    }
});
//# sourceMappingURL=vite.config.js.map