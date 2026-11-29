package com.crucible.perspective.components.gateway

import com.crucible.perspective.components.common.CrucibleComponents
import com.crucible.perspective.components.common.CrucibleMeta
import com.inductiveautomation.ignition.common.licensing.LicenseState
import com.inductiveautomation.ignition.gateway.model.AbstractGatewayModuleHook
import com.inductiveautomation.ignition.gateway.model.GatewayContext
import com.inductiveautomation.perspective.gateway.api.PerspectiveContext
import org.slf4j.LoggerFactory
import java.util.Optional

@Suppress("unused")
class CrucibleGatewayHook : AbstractGatewayModuleHook() {

    private val logger = LoggerFactory.getLogger(CrucibleMeta.MODULE_ID)
    private var perspectiveContext: PerspectiveContext? = null

    override fun setup(context: GatewayContext) {
        logger.info("Setting up Crucible Perspective Components ({} components)", CrucibleComponents.ALL.size)
        val pc = PerspectiveContext.get(context)
        perspectiveContext = pc
        // Register during setup() so existing Perspective projects resolve component IDs
        // cleanly without startup warnings before module startup() fires.
        CrucibleComponents.ALL.forEach { spec ->
            pc.componentRegistry.registerComponent(spec.descriptor)
            pc.componentModelDelegateRegistry.register(spec.id) { component ->
                JavaScriptBridgeModelDelegate(component)
            }
            logger.debug("Registered Crucible Perspective component: {}", spec.id)
        }
    }

    override fun startup(activationState: LicenseState) {
        logger.info("Crucible Perspective Components started.")
    }

    override fun shutdown() {
        val pc = perspectiveContext ?: return
        CrucibleComponents.ALL.forEach { spec ->
            pc.componentRegistry.removeComponent(spec.id)
            pc.componentModelDelegateRegistry.remove(spec.id)
        }
        logger.info("Crucible Perspective Components shut down.")
    }

    override fun getMountedResourceFolder(): Optional<String> = Optional.of("static")

    override fun getMountPathAlias(): Optional<String> = Optional.of(CrucibleMeta.MOUNT_ALIAS)

    override fun isFreeModule(): Boolean = true

    override fun isMakerEditionCompatible(): Boolean = true
}
