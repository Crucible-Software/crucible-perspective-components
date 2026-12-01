package io.forgeui.perspective.designer

import io.forgeui.perspective.common.ForgeComponents
import io.forgeui.perspective.common.ForgeMeta
import com.inductiveautomation.ignition.common.licensing.LicenseState
import com.inductiveautomation.ignition.designer.model.AbstractDesignerModuleHook
import com.inductiveautomation.ignition.designer.model.DesignerContext
import com.inductiveautomation.perspective.designer.api.PerspectiveDesignerInterface
import org.slf4j.LoggerFactory

@Suppress("unused")
class ForgeDesignerHook : AbstractDesignerModuleHook() {

    private val logger = LoggerFactory.getLogger(ForgeMeta.MODULE_ID)
    private var designerInterface: PerspectiveDesignerInterface? = null

    override fun startup(context: DesignerContext, activationState: LicenseState) {
        val pdi = PerspectiveDesignerInterface.get(context)
        designerInterface = pdi
        ForgeComponents.ALL.forEach { spec ->
            pdi.designerComponentRegistry.registerComponent(spec.descriptor)
        }
        logger.info("Registered {} Forge Perspective components in Designer.", ForgeComponents.ALL.size)
    }

    override fun shutdown() {
        val pdi = designerInterface ?: return
        ForgeComponents.ALL.forEach { spec ->
            pdi.designerComponentRegistry.removeComponent(spec.id)
        }
        logger.info("Removed Forge Perspective components from Designer.")
    }
}
