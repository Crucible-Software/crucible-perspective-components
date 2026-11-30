package com.crucible.perspective.components.common

import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test

class CrucibleComponentsTest {

    @Test
    fun `all 24 components have unique ids, schemas, palette icons, events, and per-component browser resources`() {
        assertThat(CrucibleComponents.ALL).hasSize(24)

        val ids = CrucibleComponents.ALL.map { it.id }
        assertThat(ids).doesNotHaveDuplicates()

        CrucibleComponents.ALL.forEach { spec ->
            val descriptor = spec.descriptor
            assertThat(descriptor.id()).isEqualTo(spec.id)
            assertThat(descriptor.moduleId()).isEqualTo(CrucibleMeta.MODULE_ID)
            assertThat(descriptor.schema()).isNotNull()
            assertThat(spec.icon).`as`("Designer palette icon for ${spec.id}").isNotNull()
            assertThat(descriptor.events()).hasSize(spec.events.size)

            val urls = descriptor.browserResources().map { it.path }
            assertThat(urls).contains("/res/crucible-ui/crucible-ui-utilities.css")
            assertThat(urls).contains("/res/crucible-ui/crucible-ui-${spec.bundleKey}.js")
            if (spec.hasCss) {
                assertThat(urls).contains("/res/crucible-ui/crucible-ui-${spec.bundleKey}.css")
            }
        }
    }
}
