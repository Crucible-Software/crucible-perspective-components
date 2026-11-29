package com.crucible.perspective.components.common

import com.inductiveautomation.perspective.common.api.BrowserResource

object CrucibleMeta {
    const val MODULE_ID = "com.crucible.perspective.components"
    const val MOUNT_ALIAS = "crucible-ui"
    const val PALETTE_CATEGORY = "Crucible"

    fun browserResources(bundleKey: String, hasCss: Boolean = true): Set<BrowserResource> {
        val resources = linkedSetOf(
            BrowserResource(
                "crucible-ui-$bundleKey-js",
                "/res/$MOUNT_ALIAS/crucible-ui-$bundleKey.js",
                BrowserResource.ResourceType.JS,
            ),
        )
        if (hasCss) {
            resources.add(
                BrowserResource(
                    "crucible-ui-$bundleKey-css",
                    "/res/$MOUNT_ALIAS/crucible-ui-$bundleKey.css",
                    BrowserResource.ResourceType.CSS,
                ),
            )
        }
        return resources
    }
}
