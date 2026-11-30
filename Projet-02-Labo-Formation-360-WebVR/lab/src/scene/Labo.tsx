import { useEffect, useMemo } from 'react'
import { useLoader, useThree } from '@react-three/fiber'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { Mesh, MeshStandardMaterial, PMREMGenerator } from 'three'
import { configurerChargeurGltf } from './chargeurs'
import { appliquerLightmap, preparerMateriaux } from './lightmaps'
import { construireGraphe, type GrapheScene } from './reperes'
import type { Environnement } from '../api/types'

interface Props {
  environnement: Environnement
  urlScene: string
  onGraphePret: (graphe: GrapheScene, diagnostic: Diagnostic) => void
}

export interface Diagnostic {
  maillages: number
  avecUv1: number
  lightmapsAppliquees: number
  reperesGlb: number
  orphelins: string[]
  introuvables: string[]
}

/**
 * Étapes 3.2, 3.4 et 3.5 — Chargement de la salle.
 *
 * Le composant est suspendu par `useLoader` pendant le téléchargement :
 * l'écran de chargement de l'étape 3.3 est affiché par le `<Suspense>` parent,
 * avec la progression réelle.
 */
export default function Labo({ environnement, urlScene, onGraphePret }: Props) {
  const gl = useThree((etat) => etat.gl)
  const scene3d = useThree((etat) => etat.scene)
  const sansLightmaps = environnement.assets.lightmaps.length === 0

  const gltf = useLoader(GLTFLoader, urlScene, (loader) =>
    configurerChargeurGltf(loader as GLTFLoader, gl)
  )

  // Préparation des matériaux dès que la scène est là, avant le premier rendu :
  // corriger l'espace colorimétrique après coup provoquerait un flash.
  const { scene, statsMateriaux } = useMemo(() => {
    const racine = gltf.scene
    const statsMateriaux = preparerMateriaux(racine)

    // Sans lightmaps, les reflets d'environnement portent le rendu des métaux
    // (inox, charpente) : à 0,15 ils paraissent plâtreux.
    if (sansLightmaps) {
      racine.traverse((objet) => {
        if (objet instanceof Mesh && objet.material instanceof MeshStandardMaterial) {
          objet.material.envMapIntensity = 0.45
        }
      })
    }

    return { scene: racine, statsMateriaux }
  }, [gltf, sansLightmaps])

  // Environnement de reflets généré localement (aucune HDR à télécharger) :
  // une pièce neutre, préfiltrée une seule fois au chargement.
  useEffect(() => {
    const pmrem = new PMREMGenerator(gl)
    const cible = pmrem.fromScene(new RoomEnvironment(), 0.04)
    scene3d.environment = cible.texture

    return () => {
      scene3d.environment = null
      cible.dispose()
      pmrem.dispose()
    }
  }, [gl, scene3d])

  useEffect(() => {
    let annule = false

    const finaliser = async () => {
      // Étape 3.4 — lightmaps. Le blocking du Lot 1 n'en a pas encore ;
      // l'appel est en place pour que le branchement soit prêt le jour où
      // le baking produit ses textures.
      let eclaires = 0

      for (const url of environnement.assets.lightmaps) {
        try {
          eclaires += await appliquerLightmap(scene, url)
        } catch (erreur) {
          // Une lightmap manquante dégrade le rendu, elle ne doit pas empêcher
          // d'entrer dans la salle.
          console.warn('Lightmap ignorée :', url, erreur)
        }
      }

      if (annule) return

      const graphe = construireGraphe(scene, environnement)

      onGraphePret(graphe, {
        maillages: statsMateriaux.maillages,
        avecUv1: statsMateriaux.avecUv1,
        lightmapsAppliquees: eclaires,
        reperesGlb: graphe.points.filter((p) => p.source === 'glb').length,
        orphelins: graphe.orphelins,
        introuvables: graphe.introuvables,
      })
    }

    void finaliser()

    return () => {
      annule = true
    }
  }, [environnement, onGraphePret, scene, statsMateriaux])

  return (
    <>
      {/*
        Éclairage — décision D4. La scène de production sera éclairée par
        ses lightmaps précalculées ; ce qui suit n'existe que pour rendre le
        blocking lisible tant que le baking du Lot 1.7 n'a pas eu lieu, et
        disparaîtra le jour où les lightmaps arriveront.
      */}
      {sansLightmaps ? (
        <>
          {/* Ciel clair au-dessus, béton chaud en dessous */}
          <hemisphereLight args={['#f4f1ea', '#6d655b', 0.85]} />
          <ambientLight intensity={0.18} />
          {/* Lumière du jour qui entre par la verrière nord */}
          <directionalLight position={[5, 7, -5]} intensity={1.3} color="#eef4ff" />
          {/* Réglettes LED : une source chaude par paire de luminaires */}
          {[2.5, 5, 7.5].map((x) => (
            <pointLight key={x} position={[x, 2.55, 4]} intensity={5} distance={9} decay={2} color="#ffe9cc" />
          ))}
        </>
      ) : (
        <ambientLight intensity={0.25} />
      )}

      <primitive object={scene} />
    </>
  )
}
