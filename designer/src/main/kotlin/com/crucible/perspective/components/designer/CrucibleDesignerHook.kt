package com.crucible.perspective.components.designer

import com.crucible.perspective.components.common.CrucibleComponents
import com.crucible.perspective.components.common.CrucibleMeta
import com.inductiveautomation.ignition.common.licensing.LicenseState
import com.inductiveautomation.ignition.designer.model.AbstractDesignerModuleHook
import com.inductiveautomation.ignition.designer.model.DesignerContext
import com.inductiveautomation.perspective.designer.api.PerspectiveDesignerInterface
import org.slf4j.LoggerFactory

@Suppress("unused")
class CrucibleDesignerHook : AbstractDesignerModuleHook() {

    private val logger = LoggerFactory.getLogger(CrucibleMeta.MODULE_ID)
    private var designerInterface: PerspectiveDesignerInterface? = null

    override fun startup(context: DesignerContext, activationState: LicenseState) {
        val pdi = PerspectiveDesignerInterface.get(context)
        designerInterface = pdi
        CrucibleComponents.ALL.forEach { spec ->
            pdi.designerComponentRegistry.registerComponent(spec.descriptor)
        }
        logger.info("Registered {} Crucible Perspective components in Designer.", CrucibleComponents.ALL.size)
    }

    override fun shutdown() {
        val pdi = designerInterface ?: return
        CrucibleComponents.ALL.forEach { spec ->
            pdi.designerComponentRegistry.removeComponent(spec.id)
        }
        logger.info("Removed Crucible Perspective components from Designer.")
    }
}
