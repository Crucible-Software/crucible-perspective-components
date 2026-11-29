pluginManagement {
    repositories {
        gradlePluginPortal()
        mavenCentral()
        maven("https://nexus.inductiveautomation.com/repository/public/")
    }
}

rootProject.name = "crucible-perspective-components"

include(":common", ":gateway", ":designer", ":web")
