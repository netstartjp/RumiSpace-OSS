const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const ConstellationItem = sequelize.define('ConstellationItem', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    constellation_id: {
      type: DataTypes.UUID,
      allowNull: false
    },
    post_id: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    order_index: {
      type: DataTypes.INTEGER,
      defaultValue: 0
    },
    note: {
      type: DataTypes.STRING,
      allowNull: true
    }
  }, {
    tableName: 'constellation_items',
    underscored: true,
    timestamps: true
  });
  return ConstellationItem;
};
