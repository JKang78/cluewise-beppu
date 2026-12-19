;(() => {
  'use strict'

  const plans = [
    {
      name: 'Teacher Trial',
      price: 'Free',
      features: ['1 classroom', '3 assignments', 'Basic analytics'],
    },
    {
      name: 'Classroom',
      price: '¥50,000',
      period: 'per semester',
      students: 50,
      credits: 1000,
      features: [
        'Up to 50 students',
        'Unlimited assignments',
        'Full analytics, grading and feedback',
        '1,000 shared AI credits',
      ],
    },
    {
      name: 'Department',
      price: '¥300,000',
      period: 'per year',
      students: 300,
      features: ['Up to 300 students', 'Multiple teachers', 'Department analytics', 'Shared AI credits'],
    },
    {
      name: 'University',
      price: 'Custom',
      period: 'pricing',
      features: [
        'Campus-wide access',
        'Administrative controls',
        'Institutional reporting',
        'Dedicated support',
      ],
    },
  ]

  const find = (name) => plans.find((plan) => plan.name === name)
  const number = (n) => n.toLocaleString('en-US')
  const upgrade = (from, to) => plans.indexOf(to) > plans.indexOf(from)

  function usage(label, value, limit, description) {
    const amount = limit ? `${number(value)} of ${number(limit)}` : `${number(value)} ${description}`
    return `<div class="plan-usage">
      <div class="between"><span>${label}</span><b>${amount}</b></div>
      ${limit ? `<progress aria-label="${label}" aria-valuetext="${amount}" max="${limit}" value="${Math.min(limit, value)}"></progress>` : ''}
    </div>`
  }

  function render({ state, icon }) {
    const current = find(state.plan)
    const enrolled = new Set(state.classes.filter((c) => !c.archived).flatMap((c) => c.studentIds)).size
    const credits = Math.max(0, Number(state.credits) || 0)

    function card(plan) {
      const active = plan === current
      const action = upgrade(current, plan) ? 'Upgrade' : 'Switch'
      return `<article class="panel plan-card${active ? ' selected' : ''}" ${active ? 'aria-current="true"' : ''}>
        <div class="between"><h3>${plan.name}</h3>${active ? ' <span class="pill green">Current plan</span>' : ''}</div>
        <div class="plan-price"><strong>${plan.price}</strong> ${plan.period || ''}</div>
        <ul class="plan-includes">${plan.features.map((f) => `<li>${icon('tick', 16)}<span>${f}</span></li>`).join('')}</ul>
        ${active ? '' : `<button class="btn ${action === 'Upgrade' && plan === plans[plans.indexOf(current) + 1] ? 'primary' : ''}" data-plan-select="${plan.name}">${action} to ${plan.name}</button>`}
      </article>`
    }

    return `<section class="edu-plans">
      <header><h1>Education plans</h1>
      <p class="muted">Every plan includes cluewise debates, private discussions and class results. Students join free.</p></header>
      <div class="plan-options">${plans.slice(0, 2).map(card).join('')}</div>
      <p class="muted">Demo pricing. No payments will be taken.</p>
      <div>
        <details>
          <summary>${current.name} usage ${icon('down', 17)}</summary>
          ${usage('Students', enrolled, current.students, 'enrolled')}
          ${usage('AI verification credits', credits, current.credits, 'used')}
          <p class="muted">Classroom includes 1,000 shared AI verification credits.</p>
        </details>
        <details ${plans.indexOf(current) > 1 ? 'open' : ''}>
          <summary>Department and University plans ${icon('down', 17)}</summary>
          <div class="plan-options">${plans.slice(2).map(card).join('')}</div>
        </details>
      </div>
    </section>`
  }

  function review(ctx, plan) {
    const current = find(ctx.state.plan)
    const action = upgrade(current, plan) ? 'upgrade' : 'switch'
    ctx.modal(
      `${action === 'upgrade' ? 'Upgrade' : 'Switch'} to ${plan.name}?`,
      `<div class="stack plan-review">
        <p><strong>${plan.price} ${plan.period || ''}</strong></p>
        <p>This changes your demo plan only. No payment will be taken. Your classes and usage stay the same.</p>
        <p role="alert" hidden></p>
        <div class="actions-end">
          <button class="btn" data-plan-cancel>Cancel</button>
          <button class="btn primary" data-plan-confirm="${plan.name}">Confirm ${action}</button>
        </div>
      </div>`,
    )
  }

  document.addEventListener('click', async (event) => {
    const button = event.target.closest(
      'button[data-plan-select],button[data-plan-confirm],button[data-plan-cancel]',
    )
    if (!button || button.disabled) return
    const ctx = window.Edu
    if (ctx.state.role !== 'teacher' || ctx.view !== 'plans') return
    if ('planCancel' in button.dataset) return ctx.dismiss()
    const plan = find(button.dataset.planSelect || button.dataset.planConfirm)
    if (!plan) return
    if (plan.name === ctx.state.plan) return ctx.go('plans', '', true)
    if (button.dataset.planSelect) return review(ctx, plan)
    button.disabled = true
    try {
      await ctx.act('plan', { plan: plan.name })
      if (ctx.view === 'plans') ctx.go('plans', '', true)
      ctx.notify(`${plan.name} is now active in the demo.`)
    } catch (error) {
      button.disabled = false
      const message = button.closest('.plan-review').querySelector('[role=alert]')
      message.textContent = error.message || 'Couldn’t change plans. Try again.'
      message.hidden = false
    }
  })

  window.eduPlans = { render }
})()
