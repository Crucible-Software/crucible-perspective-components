package io.forgeui.perspective.common

import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test

class ForgeComponentsTest {

    @Test
    fun `all 25 components have unique ids, schemas, palette icons, events, and per-component browser resources`() {
        assertThat(ForgeComponents.ALL).hasSize(25)

        val ids = ForgeComponents.ALL.map { it.id }
        assertThat(ids).doesNotHaveDuplicates()

        ForgeComponents.ALL.forEach { spec ->
            val descriptor = spec.descriptor
            assertThat(descriptor.id()).isEqualTo(spec.id)
            assertThat(descriptor.moduleId()).isEqualTo(ForgeMeta.MODULE_ID)
            assertThat(descriptor.schema()).isNotNull()
            assertThat(spec.icon).`as`("Designer palette icon for ${spec.id}").isNotNull()
            assertThat(descriptor.events()).hasSize(spec.events.size)

            val urls = descriptor.browserResources().map { it.path }
            assertThat(urls).contains("/res/forge-ui/forge-ui-utilities.css")
            assertThat(urls).contains("/res/forge-ui/forge-ui-${spec.bundleKey}.js")
            if (spec.hasCss) {
                assertThat(urls).contains("/res/forge-ui/forge-ui-${spec.bundleKey}.css")
            }
        }
    }
}
