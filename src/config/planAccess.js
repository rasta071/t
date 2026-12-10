export const PLAN_LABELS = {
  basic: 'Essential',
  plus: 'Performance',
  ultimate: 'Ultimate',
};

export function normalizePlan(plan) {
  return Object.prototype.hasOwnProperty.call(PLAN_LABELS, plan) ? plan : 'basic';
}

export function hasPlanAccess(plan, minimumPlan = 'basic') {
  const rank = { basic: 1, plus: 2, ultimate: 3 };
  return (rank[normalizePlan(plan)] || 1) >= (rank[minimumPlan] || 1);
}

export function getPlanLabel(plan) {
  return PLAN_LABELS[normalizePlan(plan)];
}
