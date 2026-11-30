import { create } from 'zustand'

/**
 * Thème de l'interface : clair par défaut, sombre en option.
 *
 * Les couleurs vivent dans les variables CSS d'`index.css` ; ce module ne fait
 * que poser `data-theme` sur `<html>` et mémoriser le choix. Le script en tête
 * d'`index.html` applique le choix mémorisé avant le premier rendu, pour éviter
 * un flash clair au chargement chez qui a choisi le sombre.
 */
export type Theme = 'clair' | 'sombre'

const CLE = 'labo-theme'

/** Couleur de fond (et de brouillard) de la scène 3D, par thème. */
export const FOND_SCENE: Record<Theme, string> = {
  clair: '#dde4ec',
  sombre: '#0b1220',
}

function themeMemorise(): Theme {
  try {
    return localStorage.getItem(CLE) === 'sombre' ? 'sombre' : 'clair'
  } catch {
    return 'clair'
  }
}

function appliquer(theme: Theme): void {
  document.documentElement.dataset.theme = theme === 'sombre' ? 'dark' : 'light'
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', theme === 'sombre' ? '#0f172a' : '#ffffff')
}

interface EtatTheme {
  theme: Theme
  basculer: () => void
}

const initial = typeof window !== 'undefined' ? themeMemorise() : 'clair'
if (typeof document !== 'undefined') appliquer(initial)

export const useTheme = create<EtatTheme>((set, get) => ({
  theme: initial,
  basculer: () => {
    const theme: Theme = get().theme === 'clair' ? 'sombre' : 'clair'
    appliquer(theme)
    try {
      localStorage.setItem(CLE, theme)
    } catch {
      /* stockage indisponible (navigation privée) : le choix vaut pour la session */
    }
    set({ theme })
  },
}))
