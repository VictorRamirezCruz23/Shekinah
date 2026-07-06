import { homeController } from '../modules/visitor/home/homeController.js';
import { initLoginController } from '../modules/visitor/login/loginController.js';
import { initCreateCollaborator } from '../modules/admin/createCollaborator/createCollaboratorController.js'; // ✅ Correcto
import { homeAdminController } from '../modules/admin/home/homeAdminController.js';
import { initCreateAdmin } from '../modules/admin/createAdmin/createAdminController.js';
import { asistenciaController } from '../modules/collaborator/asistencia/asistenciaController.js';
import { adminAsistenciasController } from '../modules/admin/adminAsistencias/adminAsistenciasController.js';

export const routes = {

    "/": {
        view: "/modules/visitor/home/home.html",
        controller: homeController,
    },

    "/iniciarSesion": {
        view: "/modules/visitor/login/login.html",
        controller: initLoginController,
    },

    "/crearColaborador": {
        view: "/modules/admin/createCollaborator/createCollaborator.html",
        controller: initCreateCollaborator, // ✅ Correcto
    },

    "/dashboard": {
        view: "/modules/admin/home/homeAdmin.html",
        controller: homeAdminController,
    },

    "/crearAdmin": {
        view: "/modules/admin/createAdmin/createAdmin.html",
        controller: initCreateAdmin,
    },

    "/asistencia": {
        view: "/modules/collaborator/asistencia/asistencia.html",
        controller: asistenciaController,
    },


    "/asistencias": {
        view: "/modules/admin/adminAsistencias/adminAsistencias.html",
        controller: adminAsistenciasController,
    },




};