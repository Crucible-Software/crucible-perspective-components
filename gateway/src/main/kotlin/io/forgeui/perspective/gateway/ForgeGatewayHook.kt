package io.forgeui.perspective.gateway

import io.forgeui.perspective.common.ForgeComponents
import io.forgeui.perspective.common.ForgeMeta
import com.inductiveautomation.ignition.common.licensing.LicenseState
import com.inductiveautomation.ignition.gateway.model.AbstractGatewayModuleHook
import com.inductiveautomation.ignition.gateway.model.GatewayContext
import com.inductiveautomation.perspective.gateway.api.PerspectiveContext
import org.slf4j.LoggerFactory
import java.util.Optional

@Suppress("unused")
class ForgeGatewayHook : AbstractGatewayModuleHook() {

    private val logger = LoggerFactory.getLogger(ForgeMeta.MODULE_ID)
    private var perspectiveContext: PerspectiveContext? = null

    override fun setup(context: GatewayContext) {
        logger.info("Setting up Forge UI Kit ({} components)", ForgeComponents.ALL.size)
        val pc = PerspectiveContext.get(context)
        perspectiveContext = pc
        // Register during setup() so existing Perspective projects resolve component IDs
        // cleanly without startup warnings before module startup() fires.
        ForgeComponents.ALL.forEach { spec ->
            pc.componentRegistry.registerComponent(spec.descriptor)
            pc.componentModelDelegateRegistry.register(spec.id, ForgeDelegateRegistry.factoryFor(spec.id))
            logger.debug("Registered Forge Perspective component: {}", spec.id)
        }
    }

    override fun startup(activationState: LicenseState) {
        logger.info("Forge UI Kit started.")
    }

    override fun shutdown() {
        val pc = perspectiveContext ?: return
        ForgeComponents.ALL.forEach { spec ->
            pc.componentRegistry.removeComponent(spec.id)
            pc.componentModelDelegateRegistry.remove(spec.id)
        }
        logger.info("Forge UI Kit shut down.")
    }

    override fun getMountedResourceFolder(): Optional<String> = Optional.of("static")

    override fun getMountPathAlias(): Optional<String> = Optional.of(ForgeMeta.MOUNT_ALIAS)

    override fun isFreeModule(): Boolean = true

    override fun isMakerEditionCompatible(): Boolean = true
}
