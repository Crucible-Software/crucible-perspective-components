import org.jetbrains.kotlin.gradle.dsl.JvmTarget
import org.jetbrains.kotlin.gradle.dsl.KotlinVersion
import org.jetbrains.kotlin.gradle.tasks.KotlinCompile

plugins {
    alias(libs.plugins.modl)
    alias(libs.plugins.kotlin.jvm) apply false
    base
}

allprojects {
    group = "com.crucible.perspective.components"
    version = providers.gradleProperty("moduleVersion").getOrElse("0.3.0")
}

subprojects {
    repositories {
        maven("https://nexus.inductiveautomation.com/repository/public/")
        mavenCentral()
    }

    plugins.withId("java") {
        extensions.configure<JavaPluginExtension> {
            sourceCompatibility = JavaVersion.VERSION_17
            targetCompatibility = JavaVersion.VERSION_17
        }
        tasks.withType<JavaCompile>().configureEach {
            options.release.set(17)
        }
    }

    plugins.withId("org.jetbrains.kotlin.jvm") {
        tasks.withType<KotlinCompile>().configureEach {
            compilerOptions {
                jvmTarget.set(JvmTarget.JVM_17)
                // Match Ignition 8.3's bundled kotlin-stdlib (1.9.20) for runtime compatibility.
                apiVersion.set(KotlinVersion.KOTLIN_1_9)
                languageVersion.set(KotlinVersion.KOTLIN_1_9)
            }
        }
    }
}

ignitionModule {
    name.set("Crucible Perspective Components")
    fileName.set("Crucible-Perspective-Components-Ignition83-${project.version}.modl")
    id.set("com.crucible.perspective.components")
    moduleVersion.set(project.version.toString())
    moduleDescription.set(
        "Open-source 24-component UI suite for Ignition 8.3 Perspective: SFC Monitor, Data Grid, " +
            "Gantt, shadcn/Radix Overlays & Menus (Command Palette, Toaster, Sheet, Split Pane, Combobox, " +
            "Dropdown Menu, Context Menu, Popover, Alert Dialog, Tabs, Accordion), CodeMirror 6, File Dropzone, " +
            "Flow Diagram, Zoom & Pan, Calendar, Cascader, DateTime Range Picker, ECharts 6, TipTap, MapLibre GL & zero-preflight cr-* utilities."
    )
    requiredIgnitionVersion.set(libs.versions.ignition)
    license.set("license.html")
    freeModule.set(true)

    projectScopes.putAll(
        mapOf(
            ":common" to "GD",
            ":gateway" to "G",
            ":designer" to "D",
            ":web" to "G",
        ),
    )

    moduleDependencySpecs {
        register("com.inductiveautomation.perspective") {
            scope = "GD"
            required = true
        }
    }

    hooks.putAll(
        mapOf(
            "com.crucible.perspective.components.gateway.CrucibleGatewayHook" to "G",
            "com.crucible.perspective.components.designer.CrucibleDesignerHook" to "D",
        ),
    )

    // Unsigned local builds; CI passes -PsignModule=true plus ignition.signing.* properties.
    skipModlSigning.set(!providers.gradleProperty("signModule").map { it.toBoolean() }.getOrElse(false))
}
