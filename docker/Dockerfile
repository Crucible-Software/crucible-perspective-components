FROM inductiveautomation/ignition:8.3.3

COPY --chown=2003:2003 build/Crucible-Perspective-Components-Ignition83-0.1.0.unsigned.modl \
     /usr/local/bin/ignition/user-lib/modules/Crucible-Perspective-Components.modl

COPY --chown=2003:2003 docker/projects/crucible-showcase \
     /usr/local/bin/ignition/data/projects/crucible-showcase
