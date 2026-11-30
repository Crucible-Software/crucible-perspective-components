FROM inductiveautomation/ignition:8.3.3

ARG MODL_FILE=build/Crucible-Perspective-Components-Ignition83-*.unsigned.modl

COPY --chown=2003:2003 ${MODL_FILE} \
     /usr/local/bin/ignition/user-lib/modules/Crucible-Perspective-Components.modl

COPY --chown=2003:2003 docker/projects/crucible-showcase \
     /usr/local/bin/ignition/data/projects/crucible-showcase
