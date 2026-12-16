import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

/* ==========================================================================
   CONFIGURATION
   Toutes les valeurs "réglables" au même endroit.
   ========================================================================== */
const CONFIG = {
  couleurCiel: 0x87ceeb,
  tailleGrille: 20,
  pixelRatioMax: 2, // évite de dessiner trop de pixels sur écrans HD

  camera: {
    fov: 60,
    near: 0.1,
    far: 1000,
    vueInitiale: new THREE.Vector3(12, 12, 12),
    vueDessus: new THREE.Vector3(0, 25, 0.01), // 0.01 évite le blocage vertical
    zoomMin: 5,
    zoomMax: 40,
    vitesseTransition: 6, // plus grand = transition plus rapide
  },

  axes: {
    epaisseur: 0.04,
    opacitePartieNegative: 0.35,
    couleurs: { x: 0xff3352, y: 0x8bdc00, z: 0x2890ff },
  },

  info: {
    messageDefaut: "Astuce : clic gauche + glisser pour tourner la vue",
    dureeMessage: 800, // ms
  },
};

const ORIGINE = new THREE.Vector3(0, 0, 0);

/* ==========================================================================
   SCÈNE, CAMÉRA, RENDU
   ========================================================================== */
function creerScene() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(CONFIG.couleurCiel);
  return scene;
}

function creerCamera() {
  const { fov, near, far, vueInitiale } = CONFIG.camera;
  const camera = new THREE.PerspectiveCamera(fov, window.innerWidth / window.innerHeight, near, far);
  camera.position.copy(vueInitiale);
  return camera;
}

function creerRenderer() {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, CONFIG.pixelRatioMax));
  document.body.appendChild(renderer.domElement);
  return renderer;
}

function creerLumieres(scene) {
  const soleil = new THREE.DirectionalLight(0xffffff, 1);
  soleil.position.set(10, 20, 10);
  scene.add(new THREE.AmbientLight(0xffffff, 0.6), soleil);
}

function creerControles(camera, domElement) {
  const { zoomMin, zoomMax } = CONFIG.camera;
  const controles = new OrbitControls(camera, domElement);
  controles.enableDamping = true; // inertie = mouvement fluide
  controles.dampingFactor = 0.08;
  controles.minDistance = zoomMin;
  controles.maxDistance = zoomMax;
  controles.maxPolarAngle = Math.PI / 2 - 0.05; // interdit de passer sous le sol
  controles.target.copy(ORIGINE);
  return controles;
}

/* ==========================================================================
   AXES STYLE BLENDER
   Blender : Z = hauteur. Three.js : Y = hauteur. On convertit à l'affichage.
   ========================================================================== */
function creerEtiquette(texte, couleur, opacite = 1) {
  const taille = 128;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = taille;
  const ctx = canvas.getContext("2d");

  ctx.globalAlpha = opacite;
  ctx.fillStyle = new THREE.Color(couleur).getStyle();
  ctx.beginPath();
  ctx.arc(taille / 2, taille / 2, 56, 0, Math.PI * 2);
  ctx.fill();

  ctx.globalAlpha = 1;
  ctx.fillStyle = "#111";
  ctx.font = "bold 72px Arial";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(texte, taille / 2, taille / 2 + 6);

  const materiau = new THREE.SpriteMaterial({
    map: new THREE.CanvasTexture(canvas),
    depthTest: false, // visible même derrière un cube
  });
  const sprite = new THREE.Sprite(materiau);
  sprite.scale.setScalar(0.9);
  sprite.renderOrder = 10;
  return sprite;
}

function creerBarreAxe(geometrie, couleur, direction, opacite) {
  const materiau = new THREE.MeshBasicMaterial({
    color: couleur,
    transparent: opacite < 1,
    opacity: opacite,
  });
  const barre = new THREE.Mesh(geometrie, materiau); // géométrie partagée
  barre.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);
  return barre;
}

function creerAxe({ lettre, couleur, direction, longueur }) {
  const { epaisseur, opacitePartieNegative } = CONFIG.axes;
  const geometrie = new THREE.CylinderGeometry(epaisseur, epaisseur, longueur, 8)
    .translate(0, longueur / 2, 0); // le cylindre part de l'origine
  const oppose = direction.clone().negate();
  const distanceEtiquette = longueur + 0.7;

  const etiquettePositive = creerEtiquette(lettre, couleur);
  etiquettePositive.position.copy(direction).multiplyScalar(distanceEtiquette);

  const etiquetteNegative = creerEtiquette(`-${lettre}`, couleur, 0.4);
  etiquetteNegative.position.copy(oppose).multiplyScalar(distanceEtiquette);

  return [
    creerBarreAxe(geometrie, couleur, direction, 1),
    creerBarreAxe(geometrie, couleur, oppose, opacitePartieNegative),
    etiquettePositive,
    etiquetteNegative,
  ];
}

function creerAxes() {
  const { x, y, z } = CONFIG.axes.couleurs;
  const groupe = new THREE.Group();

  const definitions = [
    { lettre: "X", couleur: x, direction: new THREE.Vector3(1, 0, 0), longueur: 10 },
    { lettre: "Y", couleur: y, direction: new THREE.Vector3(0, 0, -1), longueur: 10 },
    { lettre: "Z", couleur: z, direction: new THREE.Vector3(0, 1, 0), longueur: 6 },
  ];
  definitions.forEach((def) => groupe.add(...creerAxe(def)));
  return groupe;
}

/* ==========================================================================
   INTERFACE : BARRE D'INFO, AIDE, RACCOURCIS
   ========================================================================== */
function creerBarreInfo() {
  const element = document.getElementById("info");
  const { messageDefaut, dureeMessage } = CONFIG.info;
  let minuteur = null;

  function afficher(texte, dureeTemporaire = 0) {
    clearTimeout(minuteur);
    element.textContent = texte;
    if (dureeTemporaire > 0) {
      minuteur = setTimeout(() => (element.textContent = messageDefaut), dureeTemporaire);
    }
  }

  return {
    afficher,
    reinitialiser: () => afficher(messageDefaut),
    messageTemporaire: (texte) => afficher(texte, dureeMessage),
  };
}

function initialiserInfosSouris(domElement, barreInfo) {
  const messagesBouton = {
    0: "Rotation de la vue en cours…",
    2: "Déplacement de la vue en cours…",
  };

  domElement.addEventListener("pointerdown", (e) => {
    const message = messagesBouton[e.button];
    if (message) barreInfo.afficher(message);
  });
  window.addEventListener("pointerup", barreInfo.reinitialiser);
  domElement.addEventListener("wheel", () => barreInfo.messageTemporaire("Zoom en cours…"), {
    passive: true,
  });
  domElement.addEventListener("contextmenu", (e) => e.preventDefault()); // clic droit réservé au jeu
}

function initialiserRaccourcis(actions) {
  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; // ne pas bloquer Ctrl+A, etc.
    actions[e.key.toLowerCase()]?.();
  });
}

/* ==========================================================================
   TRANSITION DE CAMÉRA
   Interpolation indépendante du framerate (même vitesse à 30 ou 144 FPS).
   ========================================================================== */
function creerTransitionCamera(camera, controles) {
  const { vitesseTransition } = CONFIG.camera;
  let cible = null;

  // Si le joueur reprend la main, on annule la transition automatique
  controles.addEventListener("start", () => (cible = null));

  return {
    allerVers(position) {
      cible = position.clone();
    },
    mettreAJour(delta) {
      if (!cible) return;
      const facteur = 1 - Math.exp(-vitesseTransition * delta);
      camera.position.lerp(cible, facteur);
      controles.target.lerp(ORIGINE, facteur);

      if (camera.position.distanceTo(cible) < 0.05) {
        camera.position.copy(cible);
        cible = null;
      }
    },
  };
}

/* ==========================================================================
   INITIALISATION
   ========================================================================== */
const scene = creerScene();
const camera = creerCamera();
const renderer = creerRenderer();
const controles = creerControles(camera, renderer.domElement);
const transition = creerTransitionCamera(camera, controles);
const barreInfo = creerBarreInfo();
const axes = creerAxes();

creerLumieres(scene);
scene.add(new THREE.GridHelper(CONFIG.tailleGrille, CONFIG.tailleGrille), axes);

// Cube de test (sera remplacé par les cubes du joueur à l'étape 2)
const cubeTest = new THREE.Mesh(
  new THREE.BoxGeometry(1, 1, 1),
  new THREE.MeshLambertMaterial({ color: 0xe63946 })
);
cubeTest.position.set(0.5, 0.5, 0.5);
scene.add(cubeTest);

// Interface
const panneauAide = document.getElementById("aide");
const boutonAide = document.getElementById("btn-aide");
const basculerAide = () => {
  panneauAide.classList.toggle("cache");
  boutonAide.setAttribute("aria-expanded", String(!panneauAide.classList.contains("cache")));
};
const basculerAxes = () => (axes.visible = !axes.visible);

boutonAide.addEventListener("click", basculerAide);
document.getElementById("btn-reset").addEventListener("click", () => transition.allerVers(CONFIG.camera.vueInitiale));
document.getElementById("btn-dessus").addEventListener("click", () => transition.allerVers(CONFIG.camera.vueDessus));

initialiserRaccourcis({ h: basculerAide, a: basculerAxes });
initialiserInfosSouris(renderer.domElement, barreInfo);

/* ==========================================================================
   BOUCLE D'ANIMATION
   ========================================================================== */
const horloge = new THREE.Clock();

function animer() {
  const delta = Math.min(horloge.getDelta(), 0.1); // plafonné : évite les sauts après changement d'onglet

  cubeTest.rotation.y += delta * 0.6; // 0.6 rad/s, indépendant du framerate
  transition.mettreAJour(delta);
  controles.update();
  renderer.render(scene, camera);
}
renderer.setAnimationLoop(animer);

/* ==========================================================================
   REDIMENSIONNEMENT
   ========================================================================== */
window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});