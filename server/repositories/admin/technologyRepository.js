const { createCrudRepository } = require('./crudRepository');
function createRepository(poolProvider) {
  const crud = createCrudRepository(poolProvider, {
    table: 'tecnologias', fields: ["categoria_id","nombre","descripcion","icono","sitio_web"], required: ["categoria_id","nombre"],
    order: 'nombre, id'
  });
  return { createTechnology: crud.create, getTechnologyById: crud.getById, listTechnologies: crud.list, updateTechnology: crud.update, deleteTechnology: crud.remove };
}
module.exports = { createRepository };
