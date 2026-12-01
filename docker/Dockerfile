FROM inductiveautomation/ignition:8.3.3

ARG MODL_FILE=build/Forge-UI-Kit-Ignition83-*.unsigned.modl

COPY --chown=2003:2003 ${MODL_FILE} \
     /usr/local/bin/ignition/user-lib/modules/Forge-UI-Kit.modl

COPY --chown=2003:2003 docker/projects/forge-ui-showcase \
     /usr/local/bin/ignition/data/projects/forge-ui-showcase
