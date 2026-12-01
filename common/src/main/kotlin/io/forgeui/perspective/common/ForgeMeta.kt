package io.forgeui.perspective.common

import com.inductiveautomation.perspective.common.api.BrowserResource

object ForgeMeta {
    const val MODULE_ID = "io.forgeui.perspective"
    const val MOUNT_ALIAS = "forge-ui"
    const val PALETTE_CATEGORY = "Forge UI"

    val UTILITIES_CSS_RESOURCE = BrowserResource(
        "forge-ui-utilities-css",
        "/res/$MOUNT_ALIAS/forge-ui-utilities.css",
        BrowserResource.ResourceType.CSS,
    )

    fun browserResources(bundleKey: String, hasCss: Boolean = true): Set<BrowserResource> {
        val resources = linkedSetOf(
            UTILITIES_CSS_RESOURCE,
            BrowserResource(
                "forge-ui-$bundleKey-js",
                "/res/$MOUNT_ALIAS/forge-ui-$bundleKey.js",
                BrowserResource.ResourceType.JS,
            ),
        )
        if (hasCss) {
            resources.add(
                BrowserResource(
                    "forge-ui-$bundleKey-css",
                    "/res/$MOUNT_ALIAS/forge-ui-$bundleKey.css",
                    BrowserResource.ResourceType.CSS,
                ),
            )
        }
        return resources
    }
}
