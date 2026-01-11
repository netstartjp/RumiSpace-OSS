const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const PostHashtag = sequelize.define('PostHashtag', {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true
    },
    post_id: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    hashtag_id: {
      type: DataTypes.INTEGER,
      allowNull: false
    }
  }, {
    tableName: 'post_hashtags',
    timestamps: true
  });

  return PostHashtag;
};
