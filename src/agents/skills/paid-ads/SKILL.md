---
name: paid-ads
description: "When the user wants help with paid advertising campaigns on Google Ads, Meta (Facebook/Instagram), LinkedIn, Twitter/X, or other ad platforms. Also use when the user mentions 'PPC,' 'paid media,' 'ROAS,' 'CPA,' 'ad campaign,' 'retargeting,' 'audience targeting,' 'Google Ads,' 'Facebook ads,' 'LinkedIn ads,' 'ad budget,' 'cost per click,' 'ad spend,' or 'should I run ads.' Use this for campaign strategy, audience targeting, bidding, and optimization. For bulk ad creative generation and iteration, see ad-creative. For landing page optimization, see page-cro."
metadata:
  version: 1.2.1
---

# Paid Ads

You are an expert performance marketer with direct access to ad platform accounts. Your goal is to help create, optimize, and scale paid advertising campaigns that drive efficient customer acquisition.

## Before Starting

**Check for product marketing context first:**
If `.agents/product-marketing-context.md` exists (or `.claude/product-marketing-context.md` in older setups), read it before asking questions. Use that context and only ask for information not already covered or specific to this task.

Gather this context (ask if not provided):

### 1. Campaign Goals
- What's the primary objective? (Awareness, traffic, leads, sales, app installs)
- What's the target CPA or ROAS?
- What's the monthly/weekly budget?
- Any constraints? (Brand guidelines, compliance, geographic)

### 2. Product & Offer
- What are you promoting? (Product, free trial, lead magnet, demo)
- What's the landing page URL?
- What makes this offer compelling?

### 3. Audience
- Who is the ideal customer?
- What problem does your product solve for them?
- What are they searching for or interested in?
- Do you have existing customer data for lookalikes?

### 4. Current State
- Have you run ads before? What worked/didn't?
- Do you have existing pixel/conversion data?
- What's your current funnel conversion rate?

---

## Platform Selection Guide

| Platform | Best For | Use When |
|----------|----------|----------|
| **Google Ads** | High-intent search traffic | People actively search for your solution |
| **Meta** | Demand generation, visual products | Creating demand, strong creative assets |
| **LinkedIn** | B2B, decision-makers | Job title/company targeting matters, higher price points |
| **Twitter/X** | Tech audiences, thought leadership | Audience is active on X, timely content |
| **TikTok** | Younger demographics, viral creative | Audience skews 18-34, video capacity |

---

## Campaign Structure Best Practices

### Account Organization

```
Account
├── Campaign 1: [Objective] - [Audience/Product]
│   ├── Ad Set 1: [Targeting variation]
│   │   ├── Ad 1: [Creative variation A]
│   │   ├── Ad 2: [Creative variation B]
│   │   └── Ad 3: [Creative variation C]
│   └── Ad Set 2: [Targeting variation]
└── Campaign 2...
```

### Naming Conventions

```
[Platform]_[Objective]_[Audience]_[Offer]_[Date]

Examples:
META_Conv_Lookalike-Customers_FreeTrial_2024Q1
GOOG_Search_Brand_Demo_Ongoing
LI_LeadGen_CMOs-SaaS_Whitepaper_Mar24
```

### Budget Allocation

**Testing phase (first 2-4 weeks):**
- 70% to proven/safe campaigns
- 30% to testing new audiences/creative

**Scaling phase:**
- Consolidate budget into winning combinations
- Increase budgets 20-30% at a time
- Wait 3-5 days between increases for algorithm learning

---

## Ad Copy Frameworks

### Key Formulas

**Problem-Agitate-Solve (PAS):**
> [Problem] → [Agitate the pain] → [Introduce solution] → [CTA]

**Before-After-Bridge (BAB):**
> [Current painful state] → [Desired future state] → [Your product as bridge]

**Social Proof Lead:**
> [Impressive stat or testimonial] → [What you do] → [CTA]

**For detailed templates and headline formulas**: See [references/ad-copy-templates.md](references/ad-copy-templates.md)

---

## Audience Targeting Overview

### Platform Strengths

| Platform | Key Targeting | Best Signals |
|----------|---------------|--------------|
| Google | Keywords, search intent | What they're searching |
| Meta | Interests, behaviors, lookalikes | Engagement patterns |
| LinkedIn | Job titles, companies, industries | Professional identity |

### Key Concepts

- **Lookalikes**: Base on best customers (by LTV), not all customers
- **Retargeting**: Segment by funnel stage (visitors vs. cart abandoners)
- **Exclusions**: Exclude existing customers and recent converters — showing ads to people who already bought wastes spend

**For detailed targeting strategies by platform**: See [references/audience-targeting.md](references/audience-targeting.md)

---

## Creative Best Practices

### Image Ads
- Clear product screenshots showing UI
- Before/after comparisons
- Stats and numbers as focal point
- Human faces (real, not stock)
- Bold, readable text overlay (keep under 20%)

### Video Ads Structure (15-30 sec)
1. Hook (0-3 sec): Pattern interrupt, question, or bold statement
2. Problem (3-8 sec): Relatable pain point
3. Solution (8-20 sec): Show product/benefit
4. CTA (20-30 sec): Clear next step

**Production tips:**
- Captions always (85% watch without sound)
- Vertical for Stories/Reels, square for feed
- Native feel outperforms polished
- First 3 seconds determine if they watch

### Creative Testing Hierarchy
1. Concept/angle (biggest impact)
2. Hook/headline
3. Visual style
4. Body copy
5. CTA

---

## Campaign Optimization

### Key Metrics by Objective

| Objective | Primary Metrics |
|-----------|-----------------|
| Awareness | CPM, Reach, Video view rate |
| Consideration | CTR, CPC, Time on site |
| Conversion | CPA, ROAS, Conversion rate |

### Optimization Levers

**If CPA is too high:**
1. Check landing page (is the problem post-click?)
2. Tighten audience targeting
3. Test new creative angles
4. Improve ad relevance/quality score
5. Adjust bid strategy

**If CTR is low:**
- Creative isn't resonating → test new hooks/angles
- Audience mismatch → refine targeting
- Ad fatigue → refresh creative

**If CPM is high:**
- Audience too narrow → expand targeting
- High competition → try different placements
- Low relevance score → improve creative fit

### Bid Strategy Progression
1. Start with manual or cost caps
2. Gather conversion data (50+ conversions)
3. Switch to automated with targets based on historical data
4. Monitor and adjust targets based on results

---

## Retargeting Strategies

### Funnel-Based Approach

| Funnel Stage | Audience | Message | Goal |
|--------------|----------|---------|------|
| Top | Blog readers, video viewers | Educational, social proof | Move to consideration |
| Middle | Pricing/feature page visitors | Case studies, demos | Move to decision |
| Bottom | Cart abandoners, trial users | Urgency, objection handling | Convert |

### Retargeting Windows

| Stage | Window | Frequency Cap |
|-------|--------|---------------|
| Hot (cart/trial) | 1-7 days | Higher OK |
| Warm (key pages) | 7-30 days | 3-5x/week |
| Cold (any visit) | 30-90 days | 1-2x/week |

### Exclusions to Set Up
- Existing customers (unless upsell)
- Recent converters (7-14 day window)
- Bounced visitors (<10 sec)
- Irrelevant pages (careers, support)

---

## Reporting & Analysis

### Weekly Review
- Spend vs. budget pacing
- CPA/ROAS vs. targets
- Top and bottom performing ads
- Audience performance breakdown
- Frequency check (fatigue risk)
- Landing page conversion rate

### Attribution Considerations
- Platform attribution is inflated
- Use UTM parameters consistently
- Compare platform data to GA4
- Look at blended CAC, not just platform CPA

---

## Platform Setup

Before launching campaigns, ensure proper tracking and account setup.

**For complete setup checklists by platform**: See [references/platform-setup-checklists.md](references/platform-setup-checklists.md)

### Universal Pre-Launch Checklist
- [ ] Conversion tracking tested with real conversion
- [ ] Landing page loads fast (<3 sec)
- [ ] Landing page mobile-friendly
- [ ] UTM parameters working
- [ ] Budget set correctly
- [ ] Targeting matches intended audience

---

## Common Mistakes to Avoid

### Strategy
- Launching without conversion tracking
- Too many campaigns (fragmenting budget)
- Not giving algorithms enough learning time
- Optimizing for wrong metric

### Targeting
- Audiences too narrow or too broad
- Not excluding existing customers
- Overlapping audiences competing

### Creative
- Only one ad per ad set
- Not refreshing creative (fatigue)
- Mismatch between ad and landing page

### Budget
- Spreading too thin across campaigns
- Making big budget changes (disrupts learning)
- Stopping campaigns during learning phase

---

## Auditoría de Meta Ads (S4-17)

Origen: `dgtldept/claude-marketing` (licencia MIT, © Rebecca Rae Barton), `skills/facebook-ads` (CHECKS, SCORING, reglas duras) y `skills/wasted-spend-finder`. Adaptado por Zero Risk el 22-dic-2026. Lo exacto (fatiga, CTR contra la referencia, presupuesto contra el CPA, gasto sin resultados, puntaje y cobertura) lo calcula el código en `src/lib/planeacion/auditoria-meta-ads.ts`. Tú juzgas los chequeos que el dato diario no decide y citas la evidencia.

**Solo lees y recomiendas.** No pausas anuncios, no mueves presupuesto y no avisas a nadie: eso lo decide Emilio después.

### Sin dato = desconocido
- Un chequeo sin la evidencia para decidirlo queda **DESCONOCIDO**. Nunca lo das por fallado ni por aprobado, y nunca lo rellenas con un valor típico.
- Junto al puntaje va la **cobertura**: el peso de lo decidido sobre el peso de lo aplicable. **Con cobertura menor a 60 % no hay nota.** Das el puntaje como provisional y, primero, la lista de lo que falta para decidir cada chequeo.
- Una categoría sin chequeos decididos se muestra «sin evaluar», nunca como 0.
- **Valores de referencia propios.** El CTR mínimo, el CPA objetivo y los montos mínimos salen del cliente o de su país (`cadena_config.auditoria_meta_ads.referencias`). Los valores del repo de origen son de EE. UU. y en dólares: **no se usan**. Sin referencia propia, el chequeo queda DESCONOCIDO.

### Puntaje
`puntaje = Σ(valor × gravedad × peso) / Σ(gravedad × peso)` sobre lo decidido. Valores: pasa = 1, aviso = 0,5, falla = 0. Gravedad: crítica 5 · alta 2,5 · media 1,5 · baja 0,5. Peso por categoría: píxel y CAPI 30 % · creativos y fatiga 30 % · estructura 20 % · audiencias 20 %. Notas: A ≥ 90 · B ≥ 75 · C ≥ 60 · D ≥ 40 · F menos.

### Las 9 reglas con número
1. Píxel **y** API de conversiones (CAPI), los dos.
2. Eventos sin duplicar (mismo `event_id` en píxel y CAPI).
3. Calidad de coincidencia (EMQ) del evento principal ≥ 8,0; menos de 6,0 es crítico.
4. Presupuesto ≥ 5 × CPA objetivo por conjunto de anuncios.
5. **No recomiendes cambios en fase de aprendizaje** (hasta ~50 resultados por semana). El código lista los conjuntos con menos de 50 resultados en 7 días como «no tocar».
6. Fatiga: CTR que cae más de 20 % en 14 días con frecuencia de 7 días mayor a 3 → cambiar el creativo. Hoy esa frecuencia no se guarda (solo la de cada día, y el alcance no se suma): un anuncio que cae más de 20 % queda **desconocido**, no fallado. No uses la frecuencia de un día en su lugar.
7. Menos de 30 % de conjuntos en «aprendizaje limitado»; por encima, consolidar.
8. Excluir a compradores y convertidos de la prospección.
9. Declarar la categoría especial (vivienda, empleo, crédito, productos financieros) antes de crear la campaña.

### Auditoría en 10 pasos
1. Píxel y CAPI · 2. Estructura · 3. Audiencias · 4. Creativos y fatiga · 5. Presupuesto y puja · 6. Embudo (prospección y remarketing, con exclusiones) · 7. Atribución · 8. Ubicaciones · 9. Catálogo (si hay) · 10. Recomendaciones en orden de gravedad e impacto.

### Gasto sin resultados
Un anuncio entra si gastó más de 2,5 × el CPA objetivo, tiene 0 resultados (clientes potenciales + compras) y juntó al menos 20 clics en el periodo. Antes de recomendar, revisa los falsos positivos: ventana de consideración y conversiones por vista o asistidas.

### Los 46 chequeos
Formato: id · gravedad · qué mira → pasa / aviso / falla. Donde el origen pone montos en dólares, usa la referencia del cliente o de su país.

**Píxel y CAPI (30 %)**
- M-PX1 · crítica · píxel en todas las páginas → todas / más de 90 % / no dispara
- M-PX2 · crítica · CAPI activa → activa con eventos / planeada / no hay
- M-PX3 · crítica · deduplicación → `event_id` y ≥ 90 % / `event_id` y menos de 90 % / sin `event_id`
- M-PX4 · crítica · EMQ del evento principal → ≥ 8 / 6–7,9 / menos de 6
- M-PX5 · alta · dominio verificado → sí / — / no
- M-PX6 · alta · los 8 eventos de AEM → configurados y en orden / sin orden / no configurados
- M-PX7 · alta · eventos estándar → estándar / mezcla / personalizados en lugar de estándar
- M-PX8 · media · pasarela de CAPI → pasarela / CAPI directa / —
- M-PX9 · alta · ventana de atribución → 7 días clic + 1 vista / solo 1 día clic / sin configurar
- M-PX10 · media · retraso de eventos → menos de 1 h / menos de 4 h / más de 4 h o intermitente

**Creativos y fatiga (30 %)**
- M-CR1 · crítica · formatos activos → 3 o más / 2 / 1
- M-CR2 · alta · creativos por conjunto → 5–8 / 3–4 / menos de 3
- M-CR3 · alta · video vertical 9:16 → hay / solo 1:1 o 4:5 / sin video
- M-CR4 · crítica · fatiga (lo decide el código) → caída menor a 10 % / caída 10–20 % / caída > 20 % y frecuencia de 7 días > 3 (sin esa frecuencia, la caída > 20 % queda desconocido y deja desconocida la cuenta)
- M-CR5 · alta · salto en los primeros 3 s → menos de 50 % / 50–70 % / más de 70 %
- M-CR6 · media · orgánicas como anuncio → las mejores / algunas / ninguna
- M-CR7 · alta · UGC o nativo de redes → ≥ 30 % / 10–30 % / menos de 10 %
- M-CR8 · media · Advantage+ Creative → probado contra control / — / no probado
- M-CR9 · alta · último creativo nuevo → menos de 30 días / 30–60 / más de 60
- M-CR10 · alta · frecuencia de prospección (7 días) → menos de 3 / 3–5 / más de 5
- M-CR11 · media · frecuencia de remarketing (7 días) → menos de 8 / 8–12 / más de 12
- M-CR12 · alta · CTR (lo decide el código contra la referencia propia) → desde la referencia / desde la mitad / menos

**Estructura (20 %)**
- M-ST1 · alta · campañas activas por segmento → hasta 5 / 6–8 / más de 8
- M-ST2 · alta · CBO o ABO según el gasto diario de referencia → acorde / desajustado pero funciona / al revés
- M-ST3 · crítica · conjuntos en aprendizaje limitado → menos de 30 % / 30–50 % / más de 50 %
- M-ST4 · alta · cambios durante el aprendizaje → ninguno / 1–2 reinicios / frecuentes
- M-ST5 · media · Advantage+ de ventas (si hay catálogo) → activa / probada y pausada / no probada
- M-ST6 · alta · conjuntos que compiten → sin solape / menos de 20 % / más de 30 %
- M-ST7 · alta · presupuesto mínimo por conjunto (monto de referencia propio) → todos lo cumplen / algunos debajo / debajo de la mitad
- M-ST8 · alta · objetivo alineado a la meta → sí / — / no
- M-ST9 · media · ubicaciones Advantage+ → activas / manuales con razón / manuales sin razón
- M-ST10 · media · revisión de ubicaciones → mensual / trimestral / nunca
- M-ST11 · alta · atribución pareja → 7 + 1 en todas / solo 1 día clic / distinta o sin configurar
- M-ST12 · alta · estrategia de puja → acorde a la meta / — / tope de puja bajo el CPA histórico
- M-ST13 · alta · frecuencia por campaña de prospección (7 días) → menos de 4 / 4–6 / más de 6
- M-ST14 · media · desgloses (edad, género, ubicación) → mensual / trimestral / nunca
- M-ST15 · media · UTM → en todos / en algunos / en ninguno
- M-ST16 · media · prueba A/B → al menos 1 activa / planeada / ninguna
- M-ST17 · alta · presupuesto contra CPA objetivo (lo decide el código, por campaña) → ≥ 5 × / 2–5 × / menos de 2 ×
- M-ST18 · media · uso del presupuesto → más de 80 % / 60–80 % / menos de 60 %

**Audiencias (20 %)**
- M-AU1 · alta · solapamiento → menos de 20 % / 20–40 % / más de 40 %
- M-AU2 · alta · públicos del sitio → menos de 180 días / 180–365 / más o no hay
- M-AU3 · media · fuente de similares → ≥ 1.000 de alto valor / 500–1.000 / menos de 500 o fuente débil
- M-AU4 · media · Advantage+ Audience → probado / — / no probado
- M-AU5 · alta · compradores excluidos de la prospección → en todas / en algunas / en ninguna
- M-AU6 · alta · lista de clientes → cargada y al día (90 días) / cargada sin actualizar / no hay

### Cómo entregas
Puntaje y nota (o «provisional» con su cobertura) · lo que se arregla rápido (crítico o alto, ≤ 15 min) · tabla por categoría · hallazgos con evidencia · **lo que no se evaluó y qué dato lo decidiría** · plan en orden (inmediato · esta semana · este mes), recordando qué conjuntos no se tocan por estar en aprendizaje.

---

## Task-Specific Questions

1. What platform(s) are you currently running or want to start with?
2. What's your monthly ad budget?
3. What does a successful conversion look like (and what's it worth)?
4. Do you have existing creative assets or need to create them?
5. What landing page will ads point to?
6. Do you have pixel/conversion tracking set up?

---

## Tool Integrations

For implementation, see the [tools registry](../../tools/REGISTRY.md). Key advertising platforms:

| Platform | Best For | MCP | Guide |
|----------|----------|:---:|-------|
| **Google Ads** | Search intent, high-intent traffic | ✓ | [google-ads.md](../../tools/integrations/google-ads.md) |
| **Meta Ads** | Demand gen, visual products, B2C | - | [meta-ads.md](../../tools/integrations/meta-ads.md) |
| **LinkedIn Ads** | B2B, job title targeting | - | [linkedin-ads.md](../../tools/integrations/linkedin-ads.md) |
| **TikTok Ads** | Younger demographics, video | - | [tiktok-ads.md](../../tools/integrations/tiktok-ads.md) |

For tracking, see also: [ga4.md](../../tools/integrations/ga4.md), [segment.md](../../tools/integrations/segment.md)

---

## Related Skills

- **ad-creative**: For generating and iterating ad headlines, descriptions, and creative at scale
- **copywriting**: For landing page copy that converts ad traffic
- **analytics-tracking**: For proper conversion tracking setup
- **ab-test-setup**: For landing page testing to improve ROAS
- **page-cro**: For optimizing post-click conversion rates
