pluginManagement {
    repositories {
        gradlePluginPortal()
        mavenCentral()
        maven("https://nexus.inductiveautomation.com/repository/public/")
    }
}

rootProject.name = "forge-ui-kit"

include(":common", ":gateway", ":designer", ":web")
