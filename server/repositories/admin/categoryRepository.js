const { createCrudRepository } = require('./crudRepository');
function createRepository(poolProvider) {
  const crud = createCrudRepository(poolProvider, {
    table: 'categorias_tecnologias', fields: ["nombre","descripcion","orden"], required: ["nombre"],
    order: 'orden, id'
  });
  return { createCategory: crud.create, getCategoryById: crud.getById, listCategories: crud.list, updateCategory: crud.update, deleteCategory: crud.remove };
}
module.exports = { createRepository };
