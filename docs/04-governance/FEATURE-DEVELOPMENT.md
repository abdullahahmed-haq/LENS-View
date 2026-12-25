# Feature development

**Purpose and scope** · Required path for additions, changes and removals.  
**Version and status** · 1.0 · Active.  
**Applicable standards** · Design Constitution, Chrome and WCAG release requirements.  
**Related** · [Constitution](../01-foundation/DESIGN-CONSTITUTION.md), [review](DESIGN-REVIEW.md), [done](DEFINITION-OF-DONE.md).

1. Read AGENTS.md and understand the user outcome and affected flows.
2. Identify relevant product and design documentation. Check the feature against Product Vision.
3. Inspect existing implementation, component consumers and available tokens. Extend established variants where they fit.
4. Evaluate privacy, accessibility, compatibility, responsive layout, permissions, and performance.
5. Design with the existing system. Document a new shared component when existing ones cannot support the flow.
6. Implement both locales and all supported appearances and state transitions together.
7. Test affected components, Chrome boundaries and regressions. Review against the Constitution and capture significant visual changes.
8. Update specifications and record meaningful decisions. Complete the Definition of Done.

| Level | Approval and evidence |
| --- | --- |
| 1 · Routine | Autonomously reuse tokens, components and documented interactions, fix defects and add localized labels. Verify affected flows. |
| 2 · Design system evolution | Justify new components, variants, semantic tokens, motion or glass tuning. Update documentation and token source and review all consumers with regression evidence. |
| 3 · Foundation | Obtain explicit owner approval before replacing fonts, icons, brand, glass, core color, motion language, or interaction philosophy. Record the change with rationale and migration evidence. |

When updating shared components, preserve existing input contracts, keyboard behavior, labels, reduced motion, and responsive support unless the documented change explicitly revises them. Test both existing and new consumers of a modified variant.
