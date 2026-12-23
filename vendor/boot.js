/* Met les outils 3D à disposition des scripts du jeu (game3d.js, menu3d.js). */
import { GLTFLoader } from "./GLTFLoader.js";
import { MeshoptDecoder } from "./meshopt_decoder.js";
window.__THREE_MOD = window.THREE;
window.__GLTFLoader = GLTFLoader;
window.__MeshoptDecoder = MeshoptDecoder;
