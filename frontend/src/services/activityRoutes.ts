import type { SkillName } from '../types/api'

/** Canonical functional module for each skill activity. */
export const skillRoutes: Record<SkillName, string> = {
  speaking: '/speaking',
  writing: '/writing',
  reading: '/reading',
  listening: '/listening',
}

export function getSkillRoute(skill: SkillName, activityId?: string) {
  const route = skillRoutes[skill]
  return activityId && skill !== 'writing' ? `${route}?activityId=${encodeURIComponent(activityId)}` : route
}

export function getPracticeActivityRoute(skill: SkillName | 'grammar', activityId?: string) {
  if (skill === 'grammar') return activityId ? `/grammar?activityId=${encodeURIComponent(activityId)}` : '/grammar'
  return getSkillRoute(skill, activityId)
}
